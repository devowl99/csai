import os
import asyncio
import json
import queue
import re
import threading
import uuid
from contextlib import asynccontextmanager
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path
from typing import Optional, Dict, Any, List, Literal

import httpx
from fastapi import FastAPI, WebSocket, WebSocketDisconnect, HTTPException, Header
from pydantic import BaseModel, Field

from stt.stt_process import stt_processing_thread  
from llm.openai_client import get_ai_client, NCS_data
from llm.openai_client import QUESTION_SCHEMA, QUESTION_SYSTEM_PROMPT, QUESTION_USER_PROMPT
from llm.openai_client import TOPIC_SCHEMA, TOPIC_SYSTEM_PROMPT, TOPIC_USER_PROMPT


# -----------------------------
# Settings
# -----------------------------
LOG_DIR = Path(__file__).parent / "logs"
LOG_DIR.mkdir(parents=True, exist_ok=True)

ROOM_ID_RE = re.compile(r"^[A-Za-z0-9_\-]{1,64}$")
PARTICIPANT_ID_RE = re.compile(r"^[A-Za-z0-9_\-]{1,64}$")

def _validate_id(value: str, pattern: re.Pattern, name: str) -> str:
    if not value or not pattern.match(value):
        raise HTTPException(status_code=400, detail=f"Invalid {name}. Use [A-Za-z0-9_-], 1~64 chars.")
    return value

def _now_iso() -> str:
    return datetime.utcnow().isoformat(timespec="milliseconds") + "Z"

def _log_path(room_id: str, participant_id: str) -> Path:
    # 경로 traversal 방지: room_id/participant_id는 정규식 검증 통과한 값만 사용
    d = LOG_DIR / room_id
    d.mkdir(parents=True, exist_ok=True)
    return d / f"{participant_id}.jsonl"


# -----------------------------
# Session / Job registries
# -----------------------------
@dataclass
class Session:
    session_id: str
    room_id: str
    participant_id: str
    audio_queue: "queue.Queue[bytes]"
    transcription_queue: "queue.Queue[dict]"
    stop_event: threading.Event
    stt_thread: threading.Thread
    sender_task: asyncio.Task


sessions_lock = threading.Lock()
sessions: dict[str, Session] = {}

file_locks_lock = threading.Lock()
file_locks: dict[Path, threading.Lock] = {}  # 파일별 lock

def _get_file_lock(path: Path) -> threading.Lock:
    with file_locks_lock:
        lock = file_locks.get(path)
        if lock is None:
            lock = threading.Lock()
            file_locks[path] = lock
        return lock


JobStatus = Literal["queued", "running", "done", "failed"]

@dataclass
class Job:
    job_id: str
    room_id: str
    status: JobStatus
    created_at: str
    started_at: Optional[str] = None
    finished_at: Optional[str] = None
    result: Optional[dict] = None
    error: Optional[str] = None


jobs_lock = threading.Lock()
jobs: dict[str, Job] = {}


# -----------------------------
# Lifespan
# -----------------------------
@asynccontextmanager
async def lifespan(app: FastAPI):
    # startup
    # (선택) 모델 preload 하고 싶으면 여기에서
    print("[LOG_DIR]", LOG_DIR.resolve())
    yield
    # shutdown: 세션 정리
    with sessions_lock:
        for sess in sessions.values():
            sess.stop_event.set()
            try:
                sess.sender_task.cancel()
            except Exception:
                pass
        sessions.clear()


app = FastAPI(lifespan=lifespan)


# -----------------------------
# Helpers: transcript 저장
# -----------------------------
def append_jsonl(path: Path, record: Dict[str, Any]) -> None:
    """
    transcript를 jsonl로 append.
    - 폴더 자동 생성
    - 파일 락
    - flush + (선택) fsync로 테스트/윈도우 환경에서도 바로 반영
    """
    lock = _get_file_lock(path)

    # ✅ 폴더가 없으면 만들어라 (이게 빠져있으면 open에서 실패)
    path.parent.mkdir(parents=True, exist_ok=True)

    line = json.dumps(record, ensure_ascii=False)

    with lock:
        with open(path, "a", encoding="utf-8", newline="\n") as f:
            f.write(line + "\n")
            f.flush()
            # ✅ pytest처럼 프로세스가 빨리 끝나는 환경에서 특히 유용
            os.fsync(f.fileno())
    print("[APPEND OK]", path.resolve())


# -----------------------------
# WS sender: queue -> ws + file
# -----------------------------
async def session_sender(
    ws: WebSocket,
    trans_q: "queue.Queue[dict]",
    stop_event: threading.Event,
    room_id: str,
    participant_id: str,
):
    """
    특정 세션의 transcription_queue 결과만 해당 websocket으로 전송.
    + transcript면 logs/{room_id}/{participant_id}.jsonl 로 저장.
    """
    log_path = _log_path(room_id, participant_id)

    try:
        while not stop_event.is_set():
            await asyncio.sleep(0.01)

            try:
                msg = trans_q.get_nowait()
            except queue.Empty:
                continue

            # 1) 저장
            if msg.get("type") == "transcript":
                print("[SAVE TRY]", room_id, participant_id, msg.get("text"))
                record = {
                    "ts": msg.get("ts") or _now_iso(),
                    "room_id": room_id,
                    "participant_id": participant_id,
                    "text": msg.get("text", ""),
                    "lang": msg.get("lang", "ko"),
                }
                # sync I/O지만 line append라 부담 적음
                append_jsonl(log_path, record)

            # 2) 클라이언트 전송(원하면 transcript도 보내고, 저장만 하고 안 보내도 됨)
            await ws.send_json(msg)

            trans_q.task_done()

    except asyncio.CancelledError:
        return
    except Exception as e:
        print("[SENDER ERROR]", repr(e))
        return


# -----------------------------
# WebSocket endpoint
# -----------------------------
@app.websocket("/ws/stt")
async def websocket_endpoint(ws: WebSocket):
    """
    Handshake query:
      ws://host/ws/stt?room_id=ROOM123&participant_id=user01
    """
    await ws.accept()

    room_id = ws.query_params.get("room_id", "")
    participant_id = ws.query_params.get("participant_id", "")

    room_id = _validate_id(room_id, ROOM_ID_RE, "room_id")
    participant_id = _validate_id(participant_id, PARTICIPANT_ID_RE, "participant_id")

    session_id = str(uuid.uuid4())
    audio_q: "queue.Queue[bytes]" = queue.Queue(maxsize=200)
    trans_q: "queue.Queue[dict]" = queue.Queue(maxsize=200)
    stop_event = threading.Event()

    stt_thread = threading.Thread(
        target=stt_processing_thread,
        args=(audio_q, trans_q, stop_event, "ko"),
        daemon=True,
    )
    stt_thread.start()

    sender_task = asyncio.create_task(session_sender(ws, trans_q, stop_event, room_id, participant_id))

    with sessions_lock:
        sessions[session_id] = Session(
            session_id=session_id,
            room_id=room_id,
            participant_id=participant_id,
            audio_queue=audio_q,
            transcription_queue=trans_q,
            stop_event=stop_event,
            stt_thread=stt_thread,
            sender_task=sender_task,
        )

    # client convenience
    await ws.send_json({"type": "session", "session_id": session_id, "room_id": room_id, "participant_id": participant_id})

    try:
        while True:
            data = await ws.receive_bytes()

            # drop policy
            try:
                audio_q.put_nowait(data)
            except queue.Full:
                try:
                    _ = audio_q.get_nowait()
                    audio_q.task_done()
                except queue.Empty:
                    pass
                try:
                    audio_q.put_nowait(data)
                except queue.Full:
                    pass

    except WebSocketDisconnect:
        pass
    finally:
        stop_event.set()
        try:
            sender_task.cancel()
        except Exception:
            pass
        with sessions_lock:
            sessions.pop(session_id, None)


# -----------------------------
# Summarize job API
# -----------------------------
class SummarizeResponse(BaseModel):
    job_id: str
    room_id: str
    status: JobStatus


class JobResponse(BaseModel):
    job_id: str
    room_id: str
    status: JobStatus
    created_at: str
    started_at: Optional[str] = None
    finished_at: Optional[str] = None
    result: Optional[dict] = None
    error: Optional[str] = None


@app.post("/api/rooms/{room_id}/summarize", response_model=SummarizeResponse)
async def summarize_room(room_id: str):
    room_id = _validate_id(room_id, ROOM_ID_RE, "room_id")

    # room 로그가 있는지 간단 체크
    room_dir = LOG_DIR / room_id
    if not room_dir.exists() or not any(room_dir.glob("*.jsonl")):
        raise HTTPException(status_code=404, detail="No transcripts found for this room_id.")

    job_id = str(uuid.uuid4())
    job = Job(job_id=job_id, room_id=room_id, status="queued", created_at=_now_iso())

    with jobs_lock:
        jobs[job_id] = job

    # background run
    asyncio.create_task(_run_summarize_job(job_id, room_id))
    return SummarizeResponse(job_id=job_id, room_id=room_id, status="queued")


@app.get("/api/jobs/{job_id}", response_model=JobResponse)
async def get_job(job_id: str):
    with jobs_lock:
        job = jobs.get(job_id)
        if not job:
            raise HTTPException(status_code=404, detail="job_id not found")
        return JobResponse(
            job_id=job.job_id,
            room_id=job.room_id,
            status=job.status,
            created_at=job.created_at,
            started_at=job.started_at,
            finished_at=job.finished_at,
            result=job.result,
            error=job.error,
        )


async def _run_summarize_job(job_id: str, room_id: str):
    # mark running
    with jobs_lock:
        job = jobs[job_id]
        job.status = "running"
        job.started_at = _now_iso()

    try:
        # blocking file I/O + 간단 분석이므로 thread로 넘김(이벤트 루프 블로킹 방지)
        result = await asyncio.to_thread(_summarize_room_sync, room_id)

        with jobs_lock:
            job = jobs[job_id]
            job.status = "done"
            job.finished_at = _now_iso()
            job.result = result

    except Exception as e:
        with jobs_lock:
            job = jobs[job_id]
            job.status = "failed"
            job.finished_at = _now_iso()
            job.error = repr(e)


def _summarize_room_sync(room_id: str) -> dict:
    """
    Placeholder 요약/분석:
    - 참여자별 발화 수/문자 수
    - 전체 텍스트 결합
    - (아주 간단한) 키워드 Top-N: 공백 토큰 빈도 (한글 정확도는 낮음, 추후 LLM로 교체)
    """
    room_dir = LOG_DIR / room_id
    files = sorted(room_dir.glob("*.jsonl"))
    if not files:
        raise RuntimeError("No transcript files")

    all_lines = []
    stats = {}

    for fp in files:
        pid = fp.stem
        stats[pid] = {"utterances": 0, "chars": 0}
        with open(fp, "r", encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if not line:
                    continue
                obj = json.loads(line)
                text = (obj.get("text") or "").strip()
                if not text:
                    continue
                stats[pid]["utterances"] += 1
                stats[pid]["chars"] += len(text)
                all_lines.append((obj.get("ts") or "", pid, text))

    # 시간순 정렬(iso string 기반)
    all_lines.sort(key=lambda x: x[0])

    full_text = "\n".join([f"[{ts}]({pid}) {txt}" for ts, pid, txt in all_lines])

    # naive keyword
    tokens = re.findall(r"[A-Za-z0-9가-힣]{2,}", full_text)
    freq = {}
    for t in tokens:
        freq[t] = freq.get(t, 0) + 1
    top_keywords = sorted(freq.items(), key=lambda x: x[1], reverse=True)[:20]

    return {
        "room_id": room_id,
        "participants": list(stats.keys()),
        "stats": stats,
        "top_keywords": [{"token": k, "count": c} for k, c in top_keywords],
        "transcript_preview": full_text[:2000],  # 너무 길어지면 잘라서
        # TODO: 여기서 LLM 요약 결과를 "summary"로 넣으면 됨
    }


def _load_room_transcript_text(room_id: str, max_chars: int = 12000) -> str:
    room_dir = LOG_DIR / room_id
    files = sorted(room_dir.glob("*.jsonl"))
    if not files:
        raise HTTPException(status_code=404, detail="No transcripts found for this room_id.")

    all_lines = []
    for fp in files:
        pid = fp.stem
        with open(fp, "r", encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if not line:
                    continue
                try:
                    obj = json.loads(line)
                except Exception:
                    continue
                ts = obj.get("ts") or ""
                text = (obj.get("text") or "").strip()
                if not text:
                    continue
                all_lines.append((ts, pid, text))

    all_lines.sort(key=lambda x: x[0])
    combined = "\n".join([f"[{ts}]({pid}) {txt}" for ts, pid, txt in all_lines])

    # 너무 길면 뒤/앞을 적당히 자르거나 최신 N chars만 사용
    if len(combined) > max_chars:
        combined = combined[-max_chars:]
    return combined

########################################################################################
########################################################################################
######################                                            ######################
######################           OpenAI API 호출 EndPoint          ###################### 
######################                                            ######################
########################################################################################
########################################################################################

# =============================
# Internal Token 검증
# =============================
INTERNAL_TOKEN = os.getenv("INTERNAL_TOKEN", "test-internal-token")

def _check_internal_token(x_internal_token: Optional[str]) -> None:
    if not x_internal_token or x_internal_token != INTERNAL_TOKEN:
        raise HTTPException(status_code=401, detail="Invalid X-Internal-Token")
    
def make_user_prompt(prompt:str, req:list) -> str:
    
    for i, job in enumerate(req):
        jobdo = NCS_data[job["highLevel"]][job["midLevel"]][job["lowLevel"]][job["jobName"]]
        req[i]["desc"] = list()
        for key in jobdo.keys():
            if key in ["hard_skill","soft_skill"]:
                req[i][key] = jobdo[key]
            else:
                if isinstance(jobdo[key],dict):
                    req[i]["desc"].append(jobdo[key]["desc"])

    payload_user = prompt.format(
        jobdos=req
        )

    return payload_user
    

# =============================
# Spring 요청 스펙에 맞춘 모델
# =============================
class JobInfo(BaseModel):
    jobId: int
    highLevel: str
    midLevel: str
    lowLevel: str
    jobName: str
    competencies: list


class TopicsGenerateRequest(BaseModel):
    groupId: int
    topicCount: int = 50
    jobs: list[JobInfo]
    callbackUrl: str
    requestId: str  # Spring에서 UUID 넣어줌

class QuestionsGenerateRequest(BaseModel):
    groupId: int
    questionCount: int = 50
    jobs: list[JobInfo]
    callbackUrl: str
    requestId: str  # Spring에서 UUID 넣어줌

class GenerateAck(BaseModel):
    groupId: int
    requestId: str
    status: Literal["QUEUED"] = "QUEUED"
    jobId: str


class TopicsCallbackBody(BaseModel):
    groupId: int
    requestId: str
    status: Literal["SUCCESS", "FAIL"]
    topics: list[str]

class QuestionsCallbackBody(BaseModel):
    groupId: int
    requestId: str
    status: Literal["SUCCESS", "FAIL"]
    questions: list[str]


# =============================
# Job 레지스트리
# =============================

@dataclass
class Job:
    job_id: str
    group_id: int
    request_id: str
    status: JobStatus
    created_at: str
    started_at: Optional[str] = None
    finished_at: Optional[str] = None
    result: Optional[dict] = None
    error: Optional[str] = None

jobs_lock = asyncio.Lock()
jobs: dict[str, Job] = {}


# =============================
# callback 전송 함수
# =============================
async def post_callback(callback_url: str, payload: dict) -> None:
    timeout = httpx.Timeout(10.0, connect=5.0)
    async with httpx.AsyncClient(timeout=timeout) as client:
        r = await client.post(callback_url, json=payload)
        r.raise_for_status()



def _safe_json_load(s: str) -> dict:
    # 모델이 가끔 ```json ...``` 으로 감싸서 줄 때 제거
    s = s.strip()
    s = re.sub(r"^```json\s*", "", s)
    s = re.sub(r"^```\s*", "", s)
    s = re.sub(r"\s*```$", "", s)
    return s



########################################################################################
######################         Questions 생성 Rest api 호출        ###################### 
########################################################################################


@app.post("/ai/topics/generate", response_model=GenerateAck)
async def generate_topics(
    req: QuestionsGenerateRequest,
    x_internal_token: Optional[str] = Header(default=None, alias="X-Internal-Token"),
):
    _check_internal_token(x_internal_token)

    job_id = str(uuid.uuid4())
    job = Job(
        job_id=job_id,
        group_id=req.groupId,
        request_id=req.requestId,
        status="queued",
        created_at=_now_iso(),
    )

    async with jobs_lock:
        jobs[job_id] = job

    # 비동기 작업 시작
    asyncio.create_task(_run_topics_job(job_id, req))

    return GenerateAck(
        groupId=req.groupId,
        requestId=req.requestId,
        status="QUEUED",
        jobId=job_id,
    )


async def _run_topics_job(job_id: str, req: QuestionsGenerateRequest):
    async with jobs_lock:
        jobs[job_id].status = "running"
        jobs[job_id].started_at = _now_iso()

    try:
        client = get_ai_client()
        user_payload = make_user_prompt(QUESTION_USER_PROMPT, req.jobs)

        # OpenAI 호출은 blocking일 수 있어서 thread로
        resp = await asyncio.to_thread(
            lambda: client.responses.create(
                        model="gpt-5-mini",
                        input=[
                            {"role": "system", "content": QUESTION_SYSTEM_PROMPT},
                            {"role": "user", "content": user_payload},
                        ],
                        text={
                            "format": {
                                "type": "json_schema",
                                "name": "question_generator",
                                "strict": True,
                                "schema": QUESTION_SCHEMA
                            }
                        },
                    )
        )
        decoder = json.JSONDecoder()
        json_text = _safe_json_load(resp.output_text)
        raw = json_text.strip()
        json_data, _ = decoder.raw_decode(raw)  # json_data: 첫 JSON, _: JSON이 끝난 위치

        # questionCount만큼 자르기
        questions = json_data["questions"][: req.questionCount]

        callback_body = QuestionsCallbackBody(
            groupId=req.groupId,
            requestId=req.requestId,
            status="SUCCESS",
            questions=questions,
        ).model_dump()

        await post_callback(req.callbackUrl, callback_body)

        async with jobs_lock:
            jobs[job_id].status = "done"
            jobs[job_id].finished_at = _now_iso()
            jobs[job_id].result = {"questions": questions}

    except Exception as e:
        err = repr(e)

        # FAIL 콜백도 보내기 (Spring이 상태 저장/리트라이 하게)
        try:
            callback_body = QuestionsCallbackBody(
                groupId=req.groupId,
                requestId=req.requestId,
                status="FAIL",
                questions=[],
            ).model_dump()
            await post_callback(req.callbackUrl, callback_body)
        except Exception:
            pass

        async with jobs_lock:
            jobs[job_id].status = "failed"
            jobs[job_id].finished_at = _now_iso()
            jobs[job_id].error = err





########################################################################################
######################           Topic 생성 Rest api 호출          ###################### 
########################################################################################


@app.post("/ai/topics/generate", response_model=GenerateAck)
async def generate_topics(
    req: TopicsGenerateRequest,
    x_internal_token: Optional[str] = Header(default=None, alias="X-Internal-Token"),
):
    _check_internal_token(x_internal_token)

    job_id = str(uuid.uuid4())
    job = Job(
        job_id=job_id,
        group_id=req.groupId,
        request_id=req.requestId,
        status="queued",
        created_at=_now_iso(),
    )

    async with jobs_lock:
        jobs[job_id] = job

    # 비동기 작업 시작
    asyncio.create_task(_run_topics_job(job_id, req))

    return GenerateAck(
        groupId=req.groupId,
        requestId=req.requestId,
        status="QUEUED",
        jobId=job_id,
    )


async def _run_topics_job(job_id: str, req: TopicsGenerateRequest):
    async with jobs_lock:
        jobs[job_id].status = "running"
        jobs[job_id].started_at = _now_iso()

    try:
        client = get_ai_client()
        user_payload = make_user_prompt(TOPIC_USER_PROMPT, req.jobs)

        # OpenAI 호출은 blocking일 수 있어서 thread로
        resp = await asyncio.to_thread(
            lambda: client.responses.create(
                        model="gpt-5-mini",
                        input=[
                            {"role": "system", "content": TOPIC_SYSTEM_PROMPT},
                            {"role": "user", "content": user_payload},
                        ],
                        text={
                            "format": {
                                "type": "json_schema",
                                "name": "topic_generator",
                                "strict": True,
                                "schema": TOPIC_SCHEMA
                            }
                        },
                    )
        )
        decoder = json.JSONDecoder()
        json_text = _safe_json_load(resp.output_text)
        raw = json_text.strip()
        json_data, _ = decoder.raw_decode(raw)  # json_data: 첫 JSON, _: JSON이 끝난 위치

        # topicCount만큼 자르기
        topics = json_data["topics"][: req.topicCount]

        callback_body = TopicsCallbackBody(
            groupId=req.groupId,
            requestId=req.requestId,
            status="SUCCESS",
            topics=topics,
        ).model_dump()

        await post_callback(req.callbackUrl, callback_body)

        async with jobs_lock:
            jobs[job_id].status = "done"
            jobs[job_id].finished_at = _now_iso()
            jobs[job_id].result = {"topics": topics}

    except Exception as e:
        err = repr(e)

        # FAIL 콜백도 보내기 (Spring이 상태 저장/리트라이 하게)
        try:
            callback_body = TopicsCallbackBody(
                groupId=req.groupId,
                requestId=req.requestId,
                status="FAIL",
                topics=[],
            ).model_dump()
            await post_callback(req.callbackUrl, callback_body)
        except Exception:
            pass

        async with jobs_lock:
            jobs[job_id].status = "failed"
            jobs[job_id].finished_at = _now_iso()
            jobs[job_id].error = err

