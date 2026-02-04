import os
import sys
import asyncio
import json
import queue
import threading
import uuid
from contextlib import asynccontextmanager
from dataclasses import dataclass
from datetime import datetime
import time
from pathlib import Path
from typing import Optional, Dict, Any, Literal
from pprint import pprint

import httpx
from fastapi import FastAPI, WebSocket, WebSocketDisconnect, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from stt.stt_process import stt_processing_thread
from config import NLP
from nlp.analyzer import Analyzer
from llm.openai_client import generate_feedback, get_ai_client

from dotenv import load_dotenv
load_dotenv()

# -----------------------------
# Settings
# -----------------------------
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


LOG_DIR: Path | None = None  # lifespan에서 확정
print("[LOG_DIR]", str(LOG_DIR))


def _now_iso() -> str:
    return datetime.utcnow().isoformat(timespec="milliseconds") + "Z"


def _safe(msg: str):
    try:
        print(msg)
    except Exception:
        sys.stdout.write(msg.encode("utf-8", "backslashreplace").decode("utf-8") + "\n")


def _validate_int(name: str, value: Any) -> int:
    if value is None:
        raise HTTPException(status_code=400, detail=f"Missing {name}")
    try:
        iv = int(value)
    except Exception:
        raise HTTPException(status_code=400, detail=f"Invalid {name}: must be int")
    if iv < 0:
        raise HTTPException(status_code=400, detail=f"Invalid {name}: must be >= 0")
    return iv


# -----------------------------
# Directory layout (프론트 식별자 기반)
# logs/
#   group_{groupId}/
#     session_{sessionId}/
#       order_{order}/
#         meta.json
#         transcript.jsonl
#         analysis.json
# -----------------------------
def _question_dir(group_id: int, session_id: int, order: int) -> Path:
    assert LOG_DIR is not None
    d = LOG_DIR / f"group_{group_id}" / f"session_{session_id}" / f"order_{order}"
    d.mkdir(parents=True, exist_ok=True)
    return d


def _meta_path(group_id: int, session_id: int, order: int) -> Path:
    return _question_dir(group_id, session_id, order) / "meta.json"


def _transcript_path(group_id: int, session_id: int, order: int) -> Path:
    return _question_dir(group_id, session_id, order) / "transcript.jsonl"


# -----------------------------
# Report Callback (Spring)
# -----------------------------
REPORT_CALLBACK_URL = os.getenv(
    "REPORT_CALLBACK_URL",
    "http://localhost:8080/internal/reports/callback/chunks",
)
INTERNAL_TOKEN = os.getenv("INTERNAL_TOKEN", "test-internal-token")


async def post_report_callback(payload: dict) -> None:
    timeout = httpx.Timeout(10.0, connect=5.0)
    headers = {"X-Internal-Token": INTERNAL_TOKEN}
    async with httpx.AsyncClient(timeout=timeout) as client:
        r = await client.post(REPORT_CALLBACK_URL, json=payload, headers=headers)
        r.raise_for_status()


# -----------------------------
# File locks
# -----------------------------
file_locks_lock = threading.Lock()
file_locks: dict[Path, threading.Lock] = {}


def _get_file_lock(path: Path) -> threading.Lock:
    with file_locks_lock:
        lock = file_locks.get(path)
        if lock is None:
            lock = threading.Lock()
            file_locks[path] = lock
        return lock


def append_jsonl(path: Path, record: Dict[str, Any]) -> None:
    lock = _get_file_lock(path)
    path.parent.mkdir(parents=True, exist_ok=True)

    line = json.dumps(record, ensure_ascii=False)
    with lock:
        with open(path, "a", encoding="utf-8", newline="\n") as f:
            f.write(line + "\n")
            f.flush()
            os.fsync(f.fileno())


def save_meta(group_id: int, session_id: int, order: int, meta: dict) -> None:
    p = _meta_path(group_id, session_id, order)
    lock = _get_file_lock(p)
    with lock:
        with open(p, "w", encoding="utf-8") as f:
            json.dump(meta, f, ensure_ascii=False, indent=2)


def load_meta(group_id: int, session_id: int, order: int) -> dict:
    p = _meta_path(group_id, session_id, order)
    if not p.exists():
        return {}
    with open(p, "r", encoding="utf-8") as f:
        return json.load(f)


# -----------------------------
# Session registry
# (WS 연결은 groupId/sessionId로 들어오고, 질문(order)는 start에서 확정)
# -----------------------------
@dataclass
class Session:
    internal_session_id: str  # 서버 내부용(uuid)
    group_id: int
    session_id: int

    audio_queue: "queue.Queue[bytes]"
    transcription_queue: "queue.Queue[dict]"
    stop_event: threading.Event
    stt_thread: threading.Thread
    sender_task: asyncio.Task

    order: Optional[int] = None
    question: str = ""


sessions_lock = threading.Lock()
sessions: dict[str, Session] = {}  # key=internal_session_id


def _get_session(internal_session_id: str) -> Optional[Session]:
    with sessions_lock:
        return sessions.get(internal_session_id)


# -----------------------------
# Analyze job registry
# -----------------------------
AnalyzeJobStatus = Literal["queued", "running", "done", "failed"]


@dataclass
class AnalyzeJob:
    job_id: str
    group_id: int
    session_id: int
    order: int
    status: AnalyzeJobStatus
    created_at: str
    started_at: Optional[str] = None
    finished_at: Optional[str] = None
    result: Optional[dict] = None
    error: Optional[str] = None

    stage: str = "queued"
    progress: float = 0.0
    heartbeat_ts: float = 0.0


analyze_jobs_lock = threading.Lock()
analyze_jobs: dict[str, AnalyzeJob] = {}


def _set_job(job_id: str, **kwargs):
    with analyze_jobs_lock:
        job = analyze_jobs.get(job_id)
        if not job:
            return
        job.heartbeat_ts = time.time()
        for k, v in kwargs.items():
            if hasattr(job, k):
                setattr(job, k, v)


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
        sentiment_label_order=["NEGATIVE", "NEUTRAL", "POSITIVE"],  # 모델 라벨 대문자
        device=NLP.DEVICE,
        sent_max_tokens=NLP.SENT_MAX_TOKENS,
        sent_overlap=NLP.SENT_OVERLAP,
        intent_min_chars=NLP.INTENT_MIN_CHARS,
        intent_score_threshold=0.0,

        summarization_repo=NLP.SUMMARIZATION_MODEL,
        sum_max_input_length=NLP.SUM_MAX_INPUT_LENGTH,
        sum_max_new_tokens=NLP.SUM_MAX_NEW_TOKENS,
        sum_num_beams=NLP.SUM_NUM_BEAMS,
    )

    async def _warmup_asr():
        from stt.stt_whisper import get_asr_pipe
        print("[ASR] warmup start")
        await asyncio.to_thread(get_asr_pipe, "ko")
        print("[ASR] warmup done")

    await _warmup_asr()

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
# WS sender: queue -> ws + file
# (order가 start 이후에 결정되므로, 매 루프에 Session 조회해 경로 결정)
# -----------------------------
async def session_sender(ws: WebSocket, internal_session_id: str):
    idle_after_stop_sec = 0.8
    max_wait_after_stop_sec = 30.0
    last_sent_ts = time.time()
    stop_set_ts = None

    try:
        while True:
            sess = _get_session(internal_session_id)
            if sess is None:
                break

            sent_any = False

            while True:
                try:
                    item = sess.transcription_queue.get_nowait()
                except queue.Empty:
                    break

                sent_any = True
                last_sent_ts = time.time()
                try:
                    sess.transcription_queue.task_done()
                except Exception:
                    pass

                if item.get("type") == "transcript":
                    record = {
                        **item,
                        "groupId": sess.group_id,
                        "sessionId": sess.session_id,
                        "order": sess.order,
                    }

                    # start(order) 이전 발화는 저장하지 않음
                    if sess.order is not None:
                        path = _transcript_path(sess.group_id, sess.session_id, sess.order)
                        append_jsonl(path, record)

                    await ws.send_json(record)
                else:
                    await ws.send_json(item)

            if sess.stop_event.is_set():
                if stop_set_ts is None:
                    stop_set_ts = time.time()

                if (time.time() - stop_set_ts) >= max_wait_after_stop_sec:
                    break

                if sess.stt_thread.is_alive():
                    await asyncio.sleep(0.01)
                    continue

                if (time.time() - last_sent_ts) >= idle_after_stop_sec and sess.transcription_queue.empty():
                    break

            if not sent_any:
                await asyncio.sleep(0.01)

        await ws.send_json({"type": "stopped"})
        await ws.close(code=1000)

    except Exception:
        pass


# -----------------------------
# WebSocket endpoint
# -----------------------------
@app.websocket("/ws/stt")
async def websocket_endpoint(ws: WebSocket):
    await ws.accept()

    # ✅ 프론트 식별자: groupId(session 그룹) + sessionId(화상회의)
    group_id = _validate_int("groupId", ws.query_params.get("groupId"))
    session_id = _validate_int("sessionId", ws.query_params.get("sessionId"))

    internal_session_id = str(uuid.uuid4())

    audio_q: "queue.Queue[bytes]" = queue.Queue(maxsize=2000)
    trans_q: "queue.Queue[dict]" = queue.Queue(maxsize=2000)
    stop_event = threading.Event()

    await ws.send_json({
        "type": "session",
        "internalSessionId": internal_session_id,  # 추적용
        "groupId": group_id,
        "sessionId": session_id,
    })

    stt_thread = threading.Thread(
        target=stt_processing_thread,
        args=(audio_q, trans_q, stop_event, "ko"),
        daemon=True,
    )
    stt_thread.start()

    sender_task = asyncio.create_task(session_sender(ws, internal_session_id))

    with sessions_lock:
        sessions[internal_session_id] = Session(
            internal_session_id=internal_session_id,
            group_id=group_id,
            session_id=session_id,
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
            if not text:
                continue

            try:
                payload = json.loads(text)
            except Exception:
                continue

            # ✅ start: order + question 저장
            if payload.get("type") == "start":
                order = _validate_int("order", payload.get("order"))
                q = (payload.get("question") or "").strip()

                with sessions_lock:
                    sess = sessions.get(internal_session_id)
                    if sess:
                        sess.order = order
                        sess.question = q

                try:
                    save_meta(group_id, session_id, order, {
                        "groupId": group_id,
                        "sessionId": session_id,
                        "order": order,
                        "question": q,
                        "ts": _now_iso(),
                    })
                except Exception:
                    pass

                await ws.send_json({"type": "start_ack", "order": order, "question_received": bool(q)})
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

        try:
            await sender_task
        except Exception:
            pass

        with sessions_lock:
            sessions.pop(internal_session_id, None)


# -----------------------------
# API Models
# -----------------------------
class AnalyzeResponse(BaseModel):
    job_id: str
    group_id: int
    session_id: int
    order: int
    status: AnalyzeJobStatus


class AnalyzeJobResponse(BaseModel):
    job_id: str
    group_id: int
    session_id: int
    order: int
    status: AnalyzeJobStatus
    created_at: str
    started_at: Optional[str] = None
    finished_at: Optional[str] = None
    result: Optional[dict] = None
    error: Optional[str] = None
    stage: str = "queued"
    progress: float = 0.0
    heartbeat_ts: float = 0.0


# -----------------------------
# Transcript loader (단일 파일)
# -----------------------------
def _load_transcripts(group_id: int, session_id: int, order: int) -> str:
    fp = _transcript_path(group_id, session_id, order)
    if not fp.exists():
        raise RuntimeError("No transcript file")

    lines = []
    with open(fp, "r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line:
                continue
            obj = json.loads(line)
            text = (obj.get("text") or "").strip()
            if text:
                lines.append((obj.get("ts") or "", text))

    lines.sort(key=lambda x: x[0])
    return "\n".join([t for _, t in lines])


def _sentiment_scalar_series(sentiment: dict) -> list[float]:
    return (sentiment or {}).get("scalar_series") or []

def _intention_str(intention: dict) -> str:
    return (intention or {}).get("display_label") or ""

# -----------------------------
# Analyze Job API
# -----------------------------
@app.post("/api/groups/{group_id}/sessions/{session_id}/orders/{order}/analyze", response_model=AnalyzeResponse)
async def analyze_question(group_id: int, session_id: int, order: int):
    """
    stop 이후 호출.
    logs/group_{groupId}/session_{sessionId}/order_{order}/ 아래 transcript.jsonl 기반 분석 후 콜백.
    """
    group_id = _validate_int("group_id", group_id)
    session_id = _validate_int("session_id", session_id)
    order = _validate_int("order", order)

    qdir = _question_dir(group_id, session_id, order)
    if not qdir.exists() or not _transcript_path(group_id, session_id, order).exists():
        raise HTTPException(status_code=404, detail="No transcripts found for (groupId, sessionId, order).")

    job_id = str(uuid.uuid4())
    job = AnalyzeJob(
        job_id=job_id,
        group_id=group_id,
        session_id=session_id,
        order=order,
        status="queued",
        created_at=_now_iso(),
        stage="queued",
        progress=0.0,
        heartbeat_ts=time.time(),
    )
    with analyze_jobs_lock:
        analyze_jobs[job_id] = job

    asyncio.create_task(_run_analyze_job(job_id, group_id, session_id, order)).add_done_callback(
        lambda t: _on_analyze_task_done(job_id, t)
    )

    return AnalyzeResponse(job_id=job_id, group_id=group_id, session_id=session_id, order=order, status="queued")


def _on_analyze_task_done(job_id: str, task: asyncio.Task):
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
            group_id=job.group_id,
            session_id=job.session_id,
            order=job.order,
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


async def _run_analyze_job(job_id: str, group_id: int, session_id: int, order: int):
    _set_job(job_id, status="running", started_at=_now_iso(), stage="start", progress=0.01)
    t0 = time.time()
    _safe(f"[ANALYZE] start job_id={job_id} groupId={group_id} sessionId={session_id} order={order}")

    try:
        result = await asyncio.wait_for(
            asyncio.to_thread(_analyze_sync, job_id, group_id, session_id, order),
            timeout=240.0,
        )

        _set_job(job_id, stage="callback", progress=0.95)

        callback_payload = _make_callback_payload_from_analysis(result)
        try:
            await post_report_callback(callback_payload)
            _safe(f"[CALLBACK] ok groupId={group_id} sessionId={session_id} order={order} job_id={job_id}")
        except Exception as e:
            result.setdefault("callback", {})
            result["callback"]["error"] = repr(e)
            _safe(f"[CALLBACK] failed: {repr(e)}")

        _set_job(job_id, status="done", finished_at=_now_iso(), stage="done", progress=1.0, result=result, error=None)
        _safe(f"[ANALYZE] done job_id={job_id} elapsed={time.time()-t0:.1f}s")

        analysis_path = _question_dir(group_id, session_id, order) / "analysis.json"
        with open(analysis_path, "w", encoding="utf-8") as f:
            json.dump(result, f, ensure_ascii=False, indent=2)

        print("\n========== ANALYZE RESULT ==========")
        pprint(result)
        print("====================================\n")

    except asyncio.TimeoutError:
        _set_job(job_id, status="failed", finished_at=_now_iso(), stage="timeout", progress=1.0, error="analyze timeout")
    except Exception as e:
        _safe(f"[ANALYZE] failed job_id={job_id} elapsed={time.time()-t0:.1f}s err={repr(e)}")
        _set_job(job_id, status="failed", finished_at=_now_iso(), stage="failed", progress=1.0, error=repr(e))
    finally:
        with analyze_jobs_lock:
            job = analyze_jobs.get(job_id)
            if job and job.status == "running":
                job.status = "failed"
                job.stage = "finally_guard"
                job.finished_at = _now_iso()
                job.error = job.error or "job ended without terminal status"


def _analyze_sync(job_id: str, group_id: int, session_id: int, order: int) -> dict:
    global analyzer
    if analyzer is None:
        raise RuntimeError("Analyzer is not initialized")

    _set_job(job_id, stage="load_logs", progress=0.10)
    full_text = _load_transcripts(group_id, session_id, order)

    meta = load_meta(group_id, session_id, order)
    question = (meta.get("question") or "").strip()

    _set_job(job_id, stage="llm_feedback", progress=0.50)
    try:
        fb = generate_feedback(question=question or "(질문 정보 없음)", answer=full_text)
    except Exception as e:
        fb = {"answer": "", "feedback": "", "error": repr(e)}

    answer_for_models = (fb.get("answer") or full_text or "").strip()

    _set_job(job_id, stage="analyze", progress=0.85)
    analysis_result = analyzer.analyze_text(
        room_id=f"{group_id}:{session_id}:{order}",   # Analyzer 내부 추적용
        participants=["single_stream"],               # 단일 스트림 명시(형식상)
        full_text=answer_for_models,
    )

    # ✅ 요약 (Analyzer가 담당)
    try:
        summary = analyzer.summarize_text(answer_for_models)
    except Exception as e:
        summary = ""

    payload = analysis_result.to_dict()

    payload["meta"] = meta
    payload["question"] = question
    payload["answer_transcript"] = answer_for_models
    payload["llm_feedback"] = fb
    payload["summarization"] = summary

    return payload


def _make_callback_payload_from_analysis(analysis: dict) -> dict:
    meta = analysis.get("meta") or {}

    group_id = meta.get("groupId")
    session_id = meta.get("sessionId")
    order = meta.get("order")
    question = (analysis.get("question") or "").strip()

    sentiment = analysis.get("sentiment") or []
    intent = analysis.get("intent") or {}
    llm_fb = analysis.get("llm_feedback") or {}

    answer = (
            llm_fb.get("answer")
            or analysis.get("answer_transcript")
            or ""
        ).strip()

    payload = {
        "groupId": int(group_id) if group_id is not None else 0,
        "sessionId": int(session_id) if session_id is not None else 0,
        "order": int(order) if order is not None else 1,
        "question_topic": question,
        "answer": answer,
        "feedback": (llm_fb.get("feedback") or ""),
        "summarization": (analysis.get("summarization") or "").strip(),
        "sentiment": _sentiment_scalar_series(sentiment),
        "intention": _intention_str(intent),
    }
    return payload


# -----------------------------
# Health check
# -----------------------------
@app.get("/api/test")
async def test_request():
    return {"result": "Hi, there"}
