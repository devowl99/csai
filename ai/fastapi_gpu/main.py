import os
import sys  
import asyncio
import json
import queue
import re
import threading
import uuid
from contextlib import asynccontextmanager
from dataclasses import dataclass
from datetime import datetime
import time
from pathlib import Path
from typing import Optional, Dict, Any, Literal
from pprint import pprint

from fastapi import FastAPI, WebSocket, WebSocketDisconnect, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from stt.stt_process import stt_processing_thread
from config import NLP
from nlp.analyzer import Analyzer
from llm.openai_client import generate_feedback, get_ai_client

# -----------------------------
# Settings
# -----------------------------
# PROJECT_ROOT = Path(__file__).resolve().parents[0]  # main.py 기준
# LOG_DIR = Path(os.getenv("LOG_DIR", PROJECT_ROOT / "logs"))
# LOG_DIR.mkdir(parents=True, exist_ok=True)
# PROJECT_ROOT = Path(os.getenv("PROJECT_ROOT", Path.cwd())).resolve()
# LOG_DIR = Path(os.getenv("LOG_DIR", PROJECT_ROOT / "logs")).resolve()
# LOG_DIR.mkdir(parents=True, exist_ok=True)





PROJECT_ROOT = Path(os.getenv("PROJECT_ROOT", Path(__file__).resolve().parent)).resolve()

def _resolve_log_dir() -> Path:
    raw = os.getenv("LOG_DIR", str(PROJECT_ROOT / "logs"))
    p = Path(raw)
    if not p.is_absolute():
        p = (PROJECT_ROOT / p).resolve()
    else:
        p = p.resolve()
    p.mkdir(parents=True, exist_ok=True)
    return p

LOG_DIR: Path | None = None  # ✅ import 시점엔 확정하지 않는다
print("[LOG_DIR]", str(LOG_DIR))

ROOM_ID_RE = re.compile(r"^[A-Za-z0-9_\-]{1,64}$")
PARTICIPANT_ID_RE = re.compile(r"^[A-Za-z0-9_\-]{1,64}$")


def _validate_id(value: str, pattern: re.Pattern, name: str) -> str:
    if not value or not pattern.match(value):
        raise HTTPException(status_code=400, detail=f"Invalid {name}. Use [A-Za-z0-9_-], 1~64 chars.")
    return value


def _now_iso() -> str:
    return datetime.utcnow().isoformat(timespec="milliseconds") + "Z"


def _log_path(room_id: str, participant_id: str) -> Path:
    d = LOG_DIR / room_id
    d.mkdir(parents=True, exist_ok=True)
    return d / f"{participant_id}.jsonl"

# -----------------------------
# Feedback function
# -----------------------------

def _question_path(room_id: str) -> Path:
    d = LOG_DIR / room_id
    d.mkdir(parents=True, exist_ok=True)
    return d / "question.json"

def save_question(room_id: str, question: str) -> None:
    p = _question_path(room_id)
    lock = _get_file_lock(p)
    with lock:
        with open(p, "w", encoding="utf-8") as f:
            json.dump({"question": question}, f, ensure_ascii=False, indent=2)

def load_question(room_id: str) -> str:
    p = _question_path(room_id)
    if not p.exists():
        return ""
    with open(p, "r", encoding="utf-8") as f:
        obj = json.load(f)
    return (obj.get("question") or "").strip()


# -----------------------------
# Session registry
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
    question: str = ""


sessions_lock = threading.Lock()
sessions: dict[str, Session] = {}

file_locks_lock = threading.Lock()
file_locks: dict[Path, threading.Lock] = {}


def _get_file_lock(path: Path) -> threading.Lock:
    with file_locks_lock:
        lock = file_locks.get(path)
        if lock is None:
            lock = threading.Lock()
            file_locks[path] = lock
        return lock


# -----------------------------
# Summarize job registry
# -----------------------------
SummJobStatus = Literal["queued", "running", "done", "failed"]


@dataclass
class SummJob:
    job_id: str
    room_id: str
    status: SummJobStatus
    created_at: str
    started_at: Optional[str] = None
    finished_at: Optional[str] = None
    result: Optional[dict] = None
    error: Optional[str] = None


summ_jobs_lock = threading.Lock()
summ_jobs: dict[str, SummJob] = {}

# -----------------------------
# NLP
# -----------------------------

# -----------------------------
# Analyze job registry
# -----------------------------
AnalyzeJobStatus = Literal["queued", "running", "done", "failed"]


@dataclass
class AnalyzeJob:
    job_id: str
    room_id: str
    status: AnalyzeJobStatus
    created_at: str
    started_at: Optional[str] = None
    finished_at: Optional[str] = None
    result: Optional[dict] = None
    error: Optional[str] = None

    # ✅ 추가
    stage: str = "queued"
    progress: float = 0.0
    heartbeat_ts: float = 0.0


def _set_job(job_id: str, **kwargs):
    with analyze_jobs_lock:
        job = analyze_jobs.get(job_id)
        if not job:
            return

        # ✅ heartbeat는 항상 갱신
        job.heartbeat_ts = time.time()

        for k, v in kwargs.items():
            if hasattr(job, k):
                setattr(job, k, v)

analyze_jobs_lock = threading.Lock()
analyze_jobs: dict[str, AnalyzeJob] = {}

analyzer: Optional[Analyzer] = None

# -----------------------------
# Lifespan
# -----------------------------
@asynccontextmanager
async def lifespan(app: FastAPI):
    global analyzer, LOG_DIR

    LOG_DIR = _resolve_log_dir()
    print("[LOG_DIR]", str(LOG_DIR))

    analyzer = Analyzer(
        intent_repo=NLP.INTENT_MODEL,
        sentiment_repo=NLP.SENTIMENT_MODEL,
        intent_label_map=NLP.INTENT_DISPLAY_MAP,
        sentiment_label_order=["NEGATIVE","NEUTRAL","POSITIVE"],
        device=NLP.DEVICE,
        sent_max_tokens=NLP.SENT_MAX_TOKENS,
        sent_overlap=NLP.SENT_OVERLAP,
        intent_min_chars=NLP.INTENT_MIN_CHARS,
        intent_score_threshold=NLP.INTENT_SCORE_THRESHOLD,
        intent_merge_adjacent=True,
    )

    # ✅ 여기서 warmup을 "완료될 때까지" 기다린다
    async def _warmup():
        from stt.stt_whisper import get_asr_pipe
        print("[ASR] warmup start")
        await asyncio.to_thread(get_asr_pipe, "ko")
        print("[ASR] warmup done")

    try:
        await _warmup()
    except Exception as e:
        # warmup 실패해도 앱은 뜨게 할지, 바로 죽일지 선택
        # 테스트 안정성 원하면 여기서 raise 하는 게 맞음
        print("[ASR] warmup failed:", repr(e))
        raise

    try:
        _ = get_ai_client()
        print("[LLM] client ready")
    except Exception as e:
        print("[LLM] client init failed:", repr(e))

    yield

    with sessions_lock:
        for sess in sessions.values():
            sess.stop_event.set()
            try:
                sess.sender_task.cancel()
            except Exception:
                pass
        sessions.clear()


app = FastAPI(lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # 테스트용. 운영에선 정적 서버 도메인만 허용
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
# -----------------------------
# Helpers: transcript 저장
# -----------------------------
def append_jsonl(path: Path, record: Dict[str, Any]) -> None:
    lock = _get_file_lock(path)
    path.parent.mkdir(parents=True, exist_ok=True)

    line = json.dumps(record, ensure_ascii=False)
    with lock:
        with open(path, "a", encoding="utf-8", newline="\n") as f:
            f.write(line + "\n")
            f.flush()
            os.fsync(f.fileno())
    print("[APPEND OK]", path.resolve())


# -----------------------------
# WS sender: queue -> ws + file
# -----------------------------
async def session_sender(ws, trans_q, stop_event, room_id, participant_id, stt_thread):
    idle_after_stop_sec = 0.8
    max_wait_after_stop_sec = 30.0  # ✅ 추가: stop 이후 최대 대기
    last_sent_ts = time.time()
    stop_set_ts = None

    try:
        while True:
            sent_any = False

            while True:
                try:
                    item = trans_q.get_nowait()
                except queue.Empty:
                    break

                sent_any = True
                last_sent_ts = time.time()
                try:
                    trans_q.task_done()
                except Exception:
                    pass

                if item.get("type") == "transcript":
                    record = {
                        **item,
                        "room_id": room_id,
                        "participant_id": participant_id,
                    }
                    append_jsonl(_log_path(room_id, participant_id), record)
                    await ws.send_json(record)
                else:
                    await ws.send_json(item)

            if stop_event.is_set():
                if stop_set_ts is None:
                    stop_set_ts = time.time()

                # ✅ thread가 살아있어도 너무 오래 기다리진 말자
                if (time.time() - stop_set_ts) >= max_wait_after_stop_sec:
                    break

                if stt_thread.is_alive():
                    await asyncio.sleep(0.01)
                    continue

                if (time.time() - last_sent_ts) >= idle_after_stop_sec and trans_q.empty():
                    break

            if not sent_any:
                await asyncio.sleep(0.01)

        await ws.send_json({"type": "stopped"})
        # ✅ 정상 close 프레임 보내기 (중요!)
        await ws.close(code=1000)
    except Exception:
        pass



# -----------------------------
# WebSocket endpoint
# -----------------------------
# main.py
@app.websocket("/ws/stt")
async def websocket_endpoint(ws: WebSocket):
    await ws.accept()

    room_id = _validate_id(ws.query_params.get("room_id", ""), ROOM_ID_RE, "room_id")
    participant_id = _validate_id(ws.query_params.get("participant_id", ""), PARTICIPANT_ID_RE, "participant_id")

    session_id = str(uuid.uuid4())
    audio_q: "queue.Queue[bytes]" = queue.Queue(maxsize=200)
    trans_q: "queue.Queue[dict]" = queue.Queue(maxsize=200)
    stop_event = threading.Event()

    # ✅ 1) 먼저 "session"을 보내서 TestClient __enter__를 즉시 풀어준다
    await ws.send_json({
        "type": "session",
        "session_id": session_id,
        "room_id": room_id,
        "participant_id": participant_id
    })

    # ✅ 2) 그 다음에야 무거운 것들(모델 로드 스레드/송신 task)을 시작
    stt_thread = threading.Thread(
        target=stt_processing_thread,
        args=(audio_q, trans_q, stop_event, "ko"),
        daemon=True,
    )
    stt_thread.start()

    sender_task = asyncio.create_task(
        session_sender(ws, trans_q, stop_event, room_id, participant_id, stt_thread)  # stt_thread 넘기기 권장
    )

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

    try:
        while True:
            msg = await ws.receive()

            if msg["type"] == "websocket.disconnect":
                break
            if msg["type"] != "websocket.receive":
                continue

            data = msg.get("bytes")
            if data is not None:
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
                continue

            text = msg.get("text")
            if text:
                try:
                    payload = json.loads(text)
                except Exception:
                    continue

                if payload.get("type") == "start":
                    q = (payload.get("question") or "").strip()
                    if q:
                        # session에 저장
                        with sessions_lock:
                            sess = sessions.get(session_id)
                            if sess:
                                sess.question = q

                        # room 메타파일 저장
                        try:
                            save_question(room_id, q)
                        except Exception:
                            pass

                    # 필요하면 ack 보내기
                    await ws.send_json({"type": "start_ack", "question_received": bool(q)})
                    continue

                if payload.get("type") == "stop":
                    stop_event.set()
                    try:
                        audio_q.put_nowait(None)
                    except queue.Full:
                        try:
                            _ = audio_q.get_nowait()
                            audio_q.task_done()
                        except queue.Empty:
                            pass
                        try:
                            audio_q.put_nowait(None)
                        except Exception:
                            pass
                    break

    except WebSocketDisconnect:
        pass

    finally:
        stop_event.set()
        try:
            audio_q.put_nowait(None)
        except Exception:
            pass
        
        # ✅ sender_task는 cancel하지 말고 끝까지 기다린다
        try:
            await sender_task
        except Exception:
            pass
        # ✅ sender_task에 "drain + stopped" 보낼 시간을 줘
        # try:
        #     await asyncio.wait_for(sender_task, timeout=20.0)
        # except asyncio.TimeoutError:
        #     sender_task.cancel()

        with sessions_lock:
            sessions.pop(session_id, None)





# -----------------------------
# Summarize job API
# -----------------------------
class SummarizeResponse(BaseModel):
    job_id: str
    room_id: str
    status: SummJobStatus


class SummJobResponse(BaseModel):
    job_id: str
    room_id: str
    status: SummJobStatus
    created_at: str
    started_at: Optional[str] = None
    finished_at: Optional[str] = None
    result: Optional[dict] = None
    error: Optional[str] = None

class AnalyzeResponse(BaseModel):
    job_id: str
    room_id: str
    status: AnalyzeJobStatus


class AnalyzeJobResponse(BaseModel):
    job_id: str
    room_id: str
    status: AnalyzeJobStatus
    created_at: str
    started_at: Optional[str] = None
    finished_at: Optional[str] = None
    result: Optional[dict] = None
    error: Optional[str] = None




@app.post("/api/rooms/{room_id}/summarize", response_model=SummarizeResponse)
async def summarize_room(room_id: str):
    room_id = _validate_id(room_id, ROOM_ID_RE, "room_id")

    room_dir = LOG_DIR / room_id
    if not room_dir.exists() or not any(room_dir.glob("*.jsonl")):
        raise HTTPException(status_code=404, detail="No transcripts found for this room_id.")

    job_id = str(uuid.uuid4())
    job = SummJob(job_id=job_id, room_id=room_id, status="queued", created_at=_now_iso())

    with summ_jobs_lock:
        summ_jobs[job_id] = job

    asyncio.create_task(_run_summarize_job(job_id, room_id))
    return SummarizeResponse(job_id=job_id, room_id=room_id, status="queued")

@app.post("/api/rooms/{room_id}/analyze", response_model=AnalyzeResponse)
async def analyze_room(room_id: str):
    """
    녹음 종료(Stop) 버튼 누른 뒤 호출하는 API로 사용하면 됨.
    room_id 폴더에 쌓인 jsonl 기반으로 STT 텍스트를 합치고
    chunk -> sentiment/intent 분석 결과를 반환(Job)
    """
    room_id = _validate_id(room_id, ROOM_ID_RE, "room_id")

    room_dir = LOG_DIR / room_id
    if not room_dir.exists() or not any(room_dir.glob("*.jsonl")):
        raise HTTPException(status_code=404, detail="No transcripts found for this room_id.")

    job_id = str(uuid.uuid4())
    job = AnalyzeJob(
        job_id=job_id,
        room_id=room_id,
        status="queued",
        created_at=_now_iso(),
        stage="queued",
        progress=0.0,
        heartbeat_ts=time.time(),
    )
    with analyze_jobs_lock:
        analyze_jobs[job_id] = job

    asyncio.create_task(_run_analyze_job(job_id, room_id)).add_done_callback(
        lambda t: _on_analyze_task_done(job_id, t)
    )
    return AnalyzeResponse(job_id=job_id, room_id=room_id, status="queued")
def _on_analyze_task_done(job_id: str, task: asyncio.Task):
    # task 예외가 나면 job을 failed로 바꿔서 폴링이 끝나게 함
    try:
        exc = task.exception()
    except Exception as e:
        exc = e

    if exc is not None:
        _set_job(
            job_id,
            status="failed",
            finished_at=_now_iso(),
            stage="task_crashed",
            progress=1.0,
            error=repr(exc),
        )

@app.get("/api/analyze_jobs/{job_id}", response_model=AnalyzeJobResponse)
async def get_analyze_job(job_id: str):
    with analyze_jobs_lock:
        job = analyze_jobs.get(job_id)
        if not job:
            raise HTTPException(status_code=404, detail="job_id not found")
        return AnalyzeJobResponse(
            job_id=job.job_id,
            room_id=job.room_id,
            status=job.status,
            created_at=job.created_at,
            started_at=job.started_at,
            finished_at=job.finished_at,
            result=job.result,
            error=job.error,
            stage=job.stage,
            progress=job.progress,
            heartbeat_ts=job.heartbeat_ts,
        )

def _safe(msg: str):
    try:
        print(msg)
    except Exception:
        sys.stdout.write(msg.encode("utf-8", "backslashreplace").decode("utf-8") + "\n")

async def _run_analyze_job(job_id: str, room_id: str):
    _set_job(job_id, status="running", started_at=_now_iso(), stage="start", progress=0.01)

    t0 = time.time()
    _safe(f"[ANALYZE] start job_id={job_id} room_id={room_id}")

    try:
        # ✅ thread로 돌리기 (event loop 안 막게)
        result = await asyncio.wait_for(
            asyncio.to_thread(_analyze_room_sync, job_id, room_id),
            timeout=240.0,   # 테스트 timeout_sec=300 고려해서 여유 있게
        )
        _set_job(job_id, status="done", finished_at=_now_iso(), stage="done", progress=1.0, result=result, error=None)
        _safe(f"[ANALYZE] done job_id={job_id} elapsed={time.time()-t0:.1f}s")

        print("\n========== ANALYZE RESULT ==========")
        pprint(result)
        print("====================================\n")

        analysis_path = (LOG_DIR / room_id) / "analysis.json"
        with open(analysis_path, "w", encoding="utf-8") as f:
            json.dump(result, f, ensure_ascii=False, indent=2)

        _set_job(
            job_id,
            status="done",
            finished_at=_now_iso(),
            stage="done",
            progress=1.0,
            result=result,
            error=None,
        )
    except asyncio.TimeoutError:
        _set_job(job_id, status="failed", finished_at=_now_iso(), stage="timeout", progress=1.0, error="analyze timeout")

    except Exception as e:
        _safe(f"[ANALYZE] failed job_id={job_id} elapsed={time.time()-t0:.1f}s err={repr(e)}")
        _set_job(
            job_id,
            status="failed",
            finished_at=_now_iso(),
            stage="failed",
            progress=1.0,
            error=repr(e),
        )

    finally:
        # ✅ running으로 남는 경우만 가드
        with analyze_jobs_lock:
            job = analyze_jobs.get(job_id)
            if job and job.status == "running":
                job.status = "failed"
                job.stage = "finally_guard"
                job.finished_at = _now_iso()
                job.error = job.error or "job ended without terminal status"




@app.get("/api/jobs/{job_id}", response_model=SummJobResponse)
async def get_job(job_id: str):
    with summ_jobs_lock:
        job = summ_jobs.get(job_id)
        if not job:
            raise HTTPException(status_code=404, detail="job_id not found")
        return SummJobResponse(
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
    with summ_jobs_lock:
        job = summ_jobs[job_id]
        job.status = "running"
        job.started_at = _now_iso()

    try:
        result = await asyncio.to_thread(_summarize_room_sync, room_id)
        with summ_jobs_lock:
            job = summ_jobs[job_id]
            job.status = "done"
            job.finished_at = _now_iso()
            job.result = result
    except Exception as e:
        with summ_jobs_lock:
            job = summ_jobs[job_id]
            job.status = "failed"
            job.finished_at = _now_iso()
            job.error = repr(e)


def _load_room_transcripts(room_id: str) -> tuple[list[str], str]:
    """
    room_id 폴더 아래 participant별 jsonl을 읽어서
    - participants 리스트
    - 시간순으로 합쳐진 full transcript 텍스트
    를 반환
    """
    room_dir = LOG_DIR / room_id
    files = sorted(room_dir.glob("*.jsonl"))
    if not files:
        raise RuntimeError("No transcript files")

    all_lines = []
    participants = []

    for fp in files:
        pid = fp.stem
        participants.append(pid)
        with open(fp, "r", encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if not line:
                    continue
                obj = json.loads(line)
                ts = obj.get("ts") or ""
                text = (obj.get("text") or "").strip()
                if not text:
                    continue
                all_lines.append((ts, pid, text))

    all_lines.sort(key=lambda x: x[0])
    full_text = "\n".join([f"{txt}" for _, _, txt in all_lines])
    return participants, full_text


def _analyze_room_sync(job_id: str, room_id: str) -> dict:
    global analyzer
    if analyzer is None:
        raise RuntimeError("Analyzer is not initialized")

    _set_job(job_id, stage="load_logs", progress=0.10)
    participants, full_text = _load_room_transcripts(room_id)

    _set_job(job_id, stage="analyze", progress=0.50)
    result = analyzer.analyze_text(
        room_id=room_id,
        participants=participants,
        full_text=full_text,
    )

    payload = result.to_dict()

    question = load_question(room_id)
    payload["question"] = question
    payload["answer_transcript"] = full_text

    # ✅ LLM 피드백
    _set_job(job_id, stage="llm_feedback", progress=0.90)
    try:
        fb = generate_feedback(question=question or "(질문 정보 없음)", answer=full_text)
        payload["llm_feedback"] = fb   # {"feedback": "..."}
    except Exception as e:
        payload["llm_feedback"] = {"feedback": "", "error": repr(e)}

    return payload




def _summarize_room_sync(room_id: str) -> dict:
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

    all_lines.sort(key=lambda x: x[0])
    full_text = "\n".join([f"[{ts}]({pid}) {txt}" for ts, pid, txt in all_lines])

    tokens = re.findall(r"[A-Za-z0-9가-힣]{2,}", full_text)
    freq: dict[str, int] = {}
    for t in tokens:
        freq[t] = freq.get(t, 0) + 1
    top_keywords = sorted(freq.items(), key=lambda x: x[1], reverse=True)[:20]

    return {
        "room_id": room_id,
        "participants": list(stats.keys()),
        "stats": stats,
        "top_keywords": [{"token": k, "count": c} for k, c in top_keywords],
        "transcript_preview": full_text[:2000],
    }





@app.get("/api/test")
async def test_request():
    return {"result":"Hi, there"}
