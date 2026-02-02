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
from typing import Optional, Dict, Any, Literal

from fastapi import FastAPI, WebSocket, WebSocketDisconnect, HTTPException
from pydantic import BaseModel

from stt.stt_process import stt_processing_thread
from config import NLP
from nlp.analyzer import Analyzer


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
    d = LOG_DIR / room_id
    d.mkdir(parents=True, exist_ok=True)
    return d / f"{participant_id}.jsonl"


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


analyze_jobs_lock = threading.Lock()
analyze_jobs: dict[str, AnalyzeJob] = {}

analyzer: Optional[Analyzer] = None

# -----------------------------
# Lifespan
# -----------------------------
@asynccontextmanager
async def lifespan(app: FastAPI):
    global analyzer
    print("[LOG_DIR]", LOG_DIR.resolve())

    analyzer = Analyzer(
        intent_repo=NLP.INTENT_MODEL,
        sentiment_repo=NLP.SENTIMENT_MODEL,
        intent_label_map=NLP.INTENT_LABEL_MAP,   # ✅ 추가
        sentiment_label_order=["positive", "neutral", "negative"],  # 모델 라벨명이 다르면 config에서 조정
        device=NLP.DEVICE,
        sent_max_tokens=NLP.SENT_MAX_TOKENS,
        sent_overlap=NLP.SENT_OVERLAP,
        intent_min_chars=NLP.INTENT_MIN_CHARS,
        intent_score_threshold=NLP.INTENT_SCORE_THRESHOLD,
        intent_merge_adjacent=True,
    )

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
async def session_sender(
    ws: WebSocket,
    trans_q: "queue.Queue[dict]",
    stop_event: threading.Event,
    room_id: str,
    participant_id: str,
):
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
                record = {
                    "ts": msg.get("ts") or _now_iso(),
                    "room_id": room_id,
                    "participant_id": participant_id,
                    "text": msg.get("text", ""),
                    "lang": msg.get("lang", "ko"),
                }
                append_jsonl(log_path, record)

            # 2) 클라이언트 전송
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
    ws://host/ws/stt?room_id=ROOM123&participant_id=user01
    """
    await ws.accept()

    room_id = _validate_id(ws.query_params.get("room_id", ""), ROOM_ID_RE, "room_id")
    participant_id = _validate_id(ws.query_params.get("participant_id", ""), PARTICIPANT_ID_RE, "participant_id")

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
    ✅ 녹음 종료(Stop) 버튼 누른 뒤 호출하는 API로 사용하면 됨.
    room_id 폴더에 쌓인 jsonl 기반으로 STT 텍스트를 합치고
    chunk -> sentiment/intent 분석 결과를 반환(Job)
    """
    room_id = _validate_id(room_id, ROOM_ID_RE, "room_id")

    room_dir = LOG_DIR / room_id
    if not room_dir.exists() or not any(room_dir.glob("*.jsonl")):
        raise HTTPException(status_code=404, detail="No transcripts found for this room_id.")

    job_id = str(uuid.uuid4())
    job = AnalyzeJob(job_id=job_id, room_id=room_id, status="queued", created_at=_now_iso())
    with analyze_jobs_lock:
        analyze_jobs[job_id] = job

    asyncio.create_task(_run_analyze_job(job_id, room_id))
    return AnalyzeResponse(job_id=job_id, room_id=room_id, status="queued")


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
        )


async def _run_analyze_job(job_id: str, room_id: str):
    with analyze_jobs_lock:
        job = analyze_jobs[job_id]
        job.status = "running"
        job.started_at = _now_iso()

    try:
        result = await asyncio.to_thread(_analyze_room_sync, room_id)

        # (선택) 분석 결과도 room 폴더에 저장하고 싶으면:
        analysis_path = (LOG_DIR / room_id) / "analysis.json"
        with open(analysis_path, "w", encoding="utf-8") as f:
            json.dump(result, f, ensure_ascii=False, indent=2)

        with analyze_jobs_lock:
            job = analyze_jobs[job_id]
            job.status = "done"
            job.finished_at = _now_iso()
            job.result = result
    except Exception as e:
        with analyze_jobs_lock:
            job = analyze_jobs[job_id]
            job.status = "failed"
            job.finished_at = _now_iso()
            job.error = repr(e)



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
    full_text = "\n".join([f"[{ts}]({pid}) {txt}" for ts, pid, txt in all_lines])
    return participants, full_text


def _analyze_room_sync(room_id: str) -> dict:
    global analyzer
    if analyzer is None:
        raise RuntimeError("Analyzer is not initialized")

    participants, full_text = _load_room_transcripts(room_id)

    res = analyzer.analyze_text(
        room_id=room_id,
        participants=participants,
        full_text=full_text,
    )

    # dict로 변환(응답/저장용)
    return {
        "room_id": res.room_id,
        "participants": res.participants,
        "aggregate": res.aggregate,
        "chunks": res.chunks,
        "full_transcript": res.full_transcript,
    }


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






