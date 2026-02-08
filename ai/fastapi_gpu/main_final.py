# main_final.py
import os
import sys
import asyncio
import json
import queue
import threading
import uuid
from contextlib import asynccontextmanager
from dataclasses import dataclass, field
from datetime import datetime
import time
from pathlib import Path
from typing import Optional, Dict, Any, Literal
from pprint import pprint

import httpx
from fastapi import FastAPI, WebSocket, WebSocketDisconnect, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from stt.stt_process_final import stt_processing_thread
from stt.stt_whisper import get_asr_pipe
from config import NLP
from nlp.analyzer import Analyzer
from llm.openai_client import generate_feedback, get_ai_client

from dotenv import load_dotenv
from gpu_lock import GPU_SEMA

import binascii

def _hex(b: bytes, n=32) -> str:
    return binascii.hexlify(b[:n]).decode()

def _now_ms() -> int:
    return int(time.time() * 1000)
# -----------------------------
# Settings
# -----------------------------
PROJECT_ROOT = Path(os.getenv("PROJECT_ROOT", Path(__file__).resolve().parent)).resolve()
load_dotenv(dotenv_path=PROJECT_ROOT / ".env", override=False)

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
# Directory layout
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
    "https://i14a405.p.ssafy.io/internal/reports/callback/chunks",
)
INTERNAL_TOKEN = os.getenv("INTERNAL_TOKEN", "test-internal-token")


async def post_report_callback(payload: dict) -> None:
    timeout = httpx.Timeout(10.0, connect=5.0)
    headers = {"X-Internal-Token": INTERNAL_TOKEN}
    async with httpx.AsyncClient(timeout=timeout) as client:
        r = await client.post(REPORT_CALLBACK_URL, json=payload, headers=headers)
        r.raise_for_status()


async def _enqueue_control_or_fail(audio_q: "queue.Queue[Any]", msg: dict, *, timeout_s: float = 2.0) -> None:
    """
    set_order / drain / close 같이 '유실되면 안 되는' control 메시지는
    pop으로 공간 만드는 방식 쓰지 말고, blocking put을 thread로 돌려서 보장한다.
    """
    # put(timeout) 자체가 block이므로 event loop를 막지 않게 thread로 보냄
    await asyncio.to_thread(audio_q.put, msg, True, timeout_s)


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
# -----------------------------
AnalyzeJobStatus = Literal["queued", "running", "done", "failed"]


@dataclass
class Session:
    internal_session_id: str
    group_id: int
    session_id: int

    audio_queue: "queue.Queue[Any]"
    transcription_queue: "queue.Queue[dict]"

    stop_event: threading.Event
    stt_thread: threading.Thread
    sender_task: asyncio.Task

    active_order: Optional[int] = None
    active_question: str = ""
    questions: Dict[int, str] = field(default_factory=dict)

    seg_end_events: Dict[int, asyncio.Event] = field(default_factory=dict)
    order_job_ids: Dict[int, str] = field(default_factory=dict)

    # ✅ (3) 세션 내부 상태 보호
    state_lock: threading.Lock = field(default_factory=threading.Lock)
    # ✅ (1) websocket send 경쟁 방지
    send_lock: asyncio.Lock = field(default_factory=asyncio.Lock)


sessions_lock = threading.Lock()
sessions: dict[str, Session] = {}


def _get_session(internal_session_id: str) -> Optional[Session]:
    with sessions_lock:
        return sessions.get(internal_session_id)


def _get_or_create_seg_event(sess: Session, order: int) -> asyncio.Event:
    # ✅ (3) state_lock으로 보호
    with sess.state_lock:
        ev = sess.seg_end_events.get(order)
        if ev is None:
            ev = asyncio.Event()
            sess.seg_end_events[order] = ev
        return ev


async def ws_send(sess: Session, ws: WebSocket, payload: dict):
    # ✅ (1) 모든 send는 반드시 여기로
    async with sess.send_lock:
        await ws.send_json(payload)

async def ws_send_must(sess: Session, ws: WebSocket, payload: dict, timeout_s: float = 10.0):
    """
    control 메시지(ack/segment_end)는 반드시 보내야 함.
    send가 잠깐 막혀도 재시도해서 보장한다.
    """
    t0 = time.time()
    while True:
        try:
            async with sess.send_lock:
                await asyncio.wait_for(ws.send_json(payload), timeout=1.0)
            return
        except asyncio.TimeoutError:
            if time.time() - t0 > timeout_s:
                # 여기서 예외 던지면 sender 전체가 죽을 수 있으니 로그만 남기고 포기
                _safe(f"[WS_SEND_MUST] timeout drop payload.type={payload.get('type')}")
                return
        except Exception as e:
            _safe(f"[WS_SEND_MUST] failed: {repr(e)} payload.type={payload.get('type')}")
            return


async def ws_send_best_effort(sess: Session, ws: WebSocket, payload: dict, timeout_s: float = 0.15):
    """
    transcript/vad_metrics 같이 자주 오는 메시지는 best-effort.
    client가 안 읽어서 send가 막히면 드롭하고 진행해야 control이 산다.
    """
    try:
        async with sess.send_lock:
            await asyncio.wait_for(ws.send_json(payload), timeout=timeout_s)
    except Exception:
        # 드롭
        return


# -----------------------------
# Analyze job registry
# -----------------------------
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
        sentiment_label_order=["NEGATIVE", "NEUTRAL", "POSITIVE"],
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
        
        print("[ASR] warmup start")
        with GPU_SEMA:
            await asyncio.to_thread(get_asr_pipe, "ko")
        print("[ASR] warmup done")

    await _warmup_asr()

    try:
        _ = get_ai_client()
        print("[LLM] client ready")
    except Exception as e:
        print("[LLM] client init failed:", repr(e))

    yield

    # graceful shutdown
    with sessions_lock:
        for sess in sessions.values():
            sess.stop_event.set()
            try:
                sess.audio_queue.put_nowait({"type": "close"})
            except Exception:
                pass
            try:
                sess.sender_task.cancel()
            except Exception:
                pass
        sessions.clear()


app = FastAPI(lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# -----------------------------
# WS sender
# -----------------------------
async def session_sender(ws: WebSocket, internal_session_id: str):
    """
    ✅ (2-A) STT thread가 transcript/segment_end에 order를 포함해 올린다.
    sender는 active_order에 의존하지 않고 item["order"]로 저장한다.

    ✅ (1) ws_send로만 보낸다.
    """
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
                try:
                    sess.transcription_queue.task_done()
                except Exception:
                    pass

                itype = item.get("type")

                if itype == "segment_end":
                    raw_order = item.get("order")
                    try:
                        order = int(raw_order)
                    except Exception:
                        order = None

                    if order is not None:
                        ev = _get_or_create_seg_event(sess, order)
                        if not ev.is_set():
                            ev.set()

                    await ws_send_must(sess, ws, item)
                    continue

                if itype == "transcript":
                    order = item.get("order")
                    record = {
                        **item,
                        "groupId": sess.group_id,
                        "sessionId": sess.session_id,
                    }

                    if isinstance(order, int):
                        path = _transcript_path(sess.group_id, sess.session_id, order)
                        append_jsonl(path, record)

                    await ws_send_best_effort(sess, ws, record)
                    continue

                if itype == "vad_metrics":
                    order = item.get("order")
                    if isinstance(order, int):
                        try:
                            # meta.json 업데이트로 영속화 (analyze / callback에서 사용)
                            meta = load_meta(sess.group_id, sess.session_id, order)
                            meta["vad"] = {
                                "pause_count": int(item.get("pause_count", 0)),
                                "silence_ratio": float(item.get("silence_ratio", 0.0)),
                                "pause_min_s": float(item.get("pause_min_s", 1.0)),
                                "ts": item.get("ts") or _now_iso(),
                            }
                            save_meta(sess.group_id, sess.session_id, order, meta)
                        except Exception:
                            pass

                    # (선택) FE로도 보내고 싶으면 아래 유지
                    await ws_send_best_effort(sess, ws, item)
                    continue

                await ws_send_best_effort(sess, ws, item)

            if sess.stop_event.is_set():
                break

            if not sent_any:
                await asyncio.sleep(0.01)

    except Exception:
        pass
    finally:
        return
# -----------------------------
# VAD mapping
# -----------------------------
def _silence_feedback(ratio: float) -> tuple[str, str]:
    """
    returns: (label, sentence)
    """
    r = max(0.0, min(1.0, float(ratio)))

    if r <= 0.10:
        label = "매우 매끄러움"
        msg = f"답변 구간의 침묵 비율이 {r*100:.0f}%로 낮아서 흐름이 매끄러웠어요."
    elif r <= 0.15:
        label = "대체로 안정적"
        msg = f"답변 구간의 침묵 비율이 {r*100:.0f}%로 무난했어요. 생각 정리 구간은 좋지만, 핵심 문장은 더 또렷하게 시작해보세요."
    elif r <= 0.35:
        label = "다소 끊김"
        msg = f"답변 구간의 침묵 비율이 {r*100:.0f}%로 다소 높았어요. 결론을 먼저 말하고(1문장), 근거를 2~3개로 이어가면 끊김이 줄어요."
    else:
        label = "끊김이 큼"
        msg = f"답변 구간의 침묵 비율이 {r*100:.0f}%로 높았어요. 질문을 들으면 먼저 결론 한 문장으로 시작하고, ‘첫째/둘째’ 구조로 이어가보세요."
    return label, msg


def _pause_feedback(pause_count: int, pause_min_s: float) -> tuple[str, str]:
    """
    pause_count: number of gaps >= pause_min_s between speech segments
    returns: (label, sentence)
    """
    n = max(0, int(pause_count))
    th = float(pause_min_s)

    if n == 0:
        label = "정적 거의 없음"
        msg = f"답변 중 {th:.1f}초 이상의 정적 구간이 거의 없었어요. 말의 리듬이 안정적입니다."
    elif n <= 2:
        label = "약간의 정적"
        msg = f"답변 중 {th:.1f}초 이상의 정적 구간이 {n}회 발생했어요. 멈춤이 생길 때는 ‘정리해서 말씀드리면…’ 같은 브릿지 문장을 넣어보세요."
    elif n <= 5:
        label = "정적이 잦음"
        msg = f"답변 중 {th:.1f}초 이상의 정적 구간이 {n}회 발생했어요. 첫 문장을 결론으로 고정하고, 근거를 번호(첫째/둘째)로 말하면 멈춤이 줄어들어요."
    else:
        label = "정적 매우 잦음"
        msg = f"답변 중 {th:.1f}초 이상의 정적 구간이 {n}회 발생했어요. 답변 템플릿(결론→근거2~3개→요약)을 정해두고, 키워드 2개를 먼저 말한 뒤 문장으로 확장해보세요."
    return label, msg

# -----------------------------
# Transcript loader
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


def _sentiment_scalar_series(sentiment: Any) -> list[float]:
    if isinstance(sentiment, dict):
        return sentiment.get("scalar_series") or []
    if isinstance(sentiment, list) and sentiment:
        if isinstance(sentiment[0], dict):
            return sentiment[0].get("scalar_series") or []
    return []


def _intention_str(intention: Any) -> str:
    if isinstance(intention, dict):
        return intention.get("display_label") or ""
    return ""


# -----------------------------
# Analyze job runner
# -----------------------------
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
        callback_path = _question_dir(group_id, session_id, order) / "result.json"
        with open(callback_path, "w", encoding="utf-8") as f:
            json.dump(callback_payload, f, ensure_ascii=False, indent=2)

        print("\n========== ANALYZE RESULT ==========")
        pprint(callback_payload)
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
    # ✅ Whisper와 절대 겹치지 않게 GPU 직렬화
    with GPU_SEMA:
        analysis_result = analyzer.analyze_text(
            room_id=f"{group_id}:{session_id}:{order}",
            participants=["single_stream"],
            full_text=answer_for_models,
        )
    
        try:
            summary = analyzer.summarize_text(answer_for_models)
        except Exception:
            summary = ""

    payload = analysis_result.to_dict()
    payload["meta"] = meta
    payload["question"] = question
    payload["full_transcript"] = full_text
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

    sentiment = analysis.get("sentiment")
    intent = analysis.get("intent")
    llm_fb = analysis.get("llm_feedback") or {}

    answer = (llm_fb.get("answer") or analysis.get("answer_transcript") or "").strip()

    # ---- VAD metrics -> feedback sentences ----
    vad = (meta.get("vad") or {})
    pause_count = int(vad.get("pause_count", 0))
    silence_ratio = float(vad.get("silence_ratio", 0.0))
    pause_min_s = float(vad.get("pause_min_s", 1.5))

    pause_label, pause_msg = _pause_feedback(pause_count, pause_min_s)
    silence_label, silence_msg = _silence_feedback(silence_ratio)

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
        "pause": pause_msg,
        "silence": silence_msg,
    }
    return payload


# -----------------------------
# API Models
# -----------------------------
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


# -----------------------------
# stop(order) -> segment_end 대기 -> analyze 시작
# -----------------------------
async def _schedule_analyze_after_segment_end(internal_session_id: str, order: int, job_id: str):
    sess = _get_session(internal_session_id)
    if not sess:
        _set_job(job_id, status="failed", finished_at=_now_iso(), stage="no_session", progress=1.0, error="session not found")
        return

    ev = _get_or_create_seg_event(sess, order)

    try:
        await asyncio.wait_for(ev.wait(), timeout=120.0)
        fp = _transcript_path(sess.group_id, sess.session_id, order)
        
        retry_count = 0
        while retry_count < 5: # 최대 5번 재시도 (약 1초)
            if fp.exists() and fp.stat().st_size > 0:
                # 파일이 존재하고 내용이 있으면 대기 종료
                break
            print(f"[ANALYZE_GUARD] 파일 기록 대기 중... (retry={retry_count})")
            await asyncio.sleep(0.2)
            retry_count += 1
            
        # 마지막으로 한 번 더 아주 짧게 쉬어줍니다 (파일 핸들 릴리즈 대기)
        await asyncio.sleep(0.3)
    except asyncio.TimeoutError:
        _set_job(job_id, status="failed", finished_at=_now_iso(), stage="segment_end_timeout", progress=1.0, error="segment_end timeout")
        return

    # fp = _transcript_path(sess.group_id, sess.session_id, order)
    if not fp.exists():
        _set_job(job_id, status="failed", finished_at=_now_iso(), stage="no_transcript", progress=1.0, error="No transcripts found")
        return

    t = asyncio.create_task(_run_analyze_job(job_id, sess.group_id, sess.session_id, order))
    t.add_done_callback(lambda tt: _on_analyze_task_done(job_id, tt))


# -----------------------------
# WebSocket endpoint
# -----------------------------
@app.websocket("/ws/stt")
async def websocket_endpoint(ws: WebSocket):
    await ws.accept()

    group_id = _validate_int("groupId", ws.query_params.get("groupId"))
    session_id = _validate_int("sessionId", ws.query_params.get("sessionId"))
    internal_session_id = str(uuid.uuid4())

    audio_q: "queue.Queue[Any]" = queue.Queue(maxsize=4000)
    trans_q: "queue.Queue[dict]" = queue.Queue(maxsize=4000)
    stop_event = threading.Event()

    stt_thread = threading.Thread(
        target=stt_processing_thread,
        args=(audio_q, trans_q, stop_event, "ko"),
        daemon=True,
    )
    stt_thread.start()

    # Session 먼저 등록 (send_lock 사용 위해)
    dummy_sender_task: asyncio.Task = asyncio.create_task(asyncio.sleep(0))
    sess = Session(
        internal_session_id=internal_session_id,
        group_id=group_id,
        session_id=session_id,
        audio_queue=audio_q,
        transcription_queue=trans_q,
        stop_event=stop_event,
        stt_thread=stt_thread,
        sender_task=dummy_sender_task,
    )
    with sessions_lock:
        sessions[internal_session_id] = sess

    sender_task = asyncio.create_task(session_sender(ws, internal_session_id))
    sess.sender_task = sender_task

    await ws_send_must(sess, ws, {
        "type": "session",
        "internalSessionId": internal_session_id,
        "groupId": group_id,
        "sessionId": session_id,
    })

    try:
        while True:
            msg = await ws.receive()
            # print(msg)
            if msg["type"] == "websocket.disconnect":
                break
            if msg["type"] != "websocket.receive":
                continue

            # 1) audio bytes
            data = msg.get("bytes")
            if data is not None:
                ts = _now_ms()
                head4 = data[:4]
                is_webm = (head4 == b"\x1a\x45\xdf\xa3")

                print(
                    f"[WS][{ts}] recv bytes len={len(data)} "
                    f"head4={head4.hex()} webm_header={is_webm} head32={_hex(data, 32)} "
                    f"audio_q_id={id(audio_q)} qsize_before={audio_q.qsize()}"
                )
                try:
                    audio_q.put_nowait({"type": "audio", "data": data})
                    print(f"[WS][{ts}] after_put qsize={audio_q.qsize()}")
                except queue.Full:
                    try:
                        _ = audio_q.get_nowait()
                        audio_q.task_done()
                    except Exception:
                        pass
                    try:
                        audio_q.put_nowait({"type": "audio", "data": data})
                    except Exception:
                        pass
                continue

            # 2) control json
            text = msg.get("text")
            if not text:
                continue

            try:
                payload = json.loads(text)
            except Exception:
                continue

            ptype = payload.get("type")

            # ---- 질문 시작 ----
            if ptype == "start":
                order = _validate_int("order", payload.get("order"))
                q = (payload.get("question") or "").strip()

                sess = _get_session(internal_session_id)
                if not sess:
                    # sess가 없으면 send_lock도 못 쓰니 그냥 break/continue
                    continue

                # ✅ (3) 세션 상태 락으로 보호
                with sess.state_lock:
                    sess.active_order = order
                    sess.active_question = q
                    sess.questions[order] = q
                    sess.seg_end_events[order] = asyncio.Event()

                # ✅ (2-A) STT thread에 현재 order 알려줌
                try:
                    await _enqueue_control_or_fail(audio_q, {"type": "set_order", "order": order}, timeout_s=2.0)
                except queue.Full:
                    # 여기까지 오면 queue가 2초 동안 계속 full이었다는 뜻 -> 거의 비정상 상황
                    await ws_send(sess, ws, {"type": "error", "where": "enqueue", "msg": "set_order enqueue timeout", "order": order})
                    continue

                # meta 저장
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

                await ws_send_must(sess, ws, {"type": "start_ack", "order": order, "question_received": bool(q)})
                continue

            # ---- 질문 종료(분석 트리거) ----
            if ptype == "stop":
                sess = _get_session(internal_session_id)
                if not sess:
                    continue

                order = payload.get("order")
                if order is None:
                    with sess.state_lock:
                        order = sess.active_order
                order = _validate_int("order", order)

                # 디버깅(선택)
                try:
                    _safe(f"[WS] stop received order={order} stt_thread_alive={stt_thread.is_alive()} "
                        f"audio_qsize={audio_q.qsize()} trans_qsize={trans_q.qsize()}")
                except Exception:
                    pass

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

                with sess.state_lock:
                    sess.order_job_ids[order] = job_id
                    if sess.active_order == order:
                        sess.active_order = None
                        sess.active_question = ""

                # ✅ 핵심: reset이 아니라 drain
                # ✅ drain은 무조건 들어가야 한다 (segment_end를 보장해야 analyze가 시작됨)
                try:
                    await _enqueue_control_or_fail(audio_q, {"type": "drain", "order": order}, timeout_s=3.0)
                    _safe(f"[WS] stop -> drain queued order={order}")
                except queue.Full:
                    # drain이 못 들어가면 이 order는 절대 segment_end가 안 뜰 수 있으니 job을 바로 failed 처리
                    _safe(f"[WS] stop -> drain enqueue timeout(order={order})")
                    _set_job(job_id, status="failed", finished_at=_now_iso(), stage="enqueue_failed", progress=1.0, error="drain enqueue timeout")
                    await ws_send_must(sess, ws, {"type": "stop_ack", "order": order, "jobId": job_id, "status": "failed"})
                    continue


                await ws_send_must(sess, ws, {"type": "stop_ack", "order": order, "jobId": job_id, "status": "queued"})

                # segment_end(order) 도착하면 analyze 시작
                asyncio.create_task(_schedule_analyze_after_segment_end(internal_session_id, order, job_id))
                continue

            # ---- 세션 종료(선택) ----
            if ptype == "session_end":
                break

            # unknown control
            sess = _get_session(internal_session_id)
            if sess:
                await ws_send(sess, ws, {"type": "warn", "message": f"Unknown control type: {ptype}"})

    except WebSocketDisconnect:
        pass
    finally:
        # ✅ 1. 진행 중인 분석 예약이 있다면 segment_end 대기 시도
        if sess and sess.active_order is not None:
            ev = _get_or_create_seg_event(sess, sess.active_order)
            if not ev.is_set():
                try:
                    print(f"[WS] 연결 종료 전 잔여 처리 대기 (order={sess.active_order})")
                    await asyncio.wait_for(ev.wait(), timeout=5.0) # 최대 5초 대기
                except Exception:
                    print("[WS] 대기 타임아웃 혹은 에러")

        stop_event.set()
        try:
            # ✅ 2. 모든 작업이 끝난 것을 확인 후 스레드 종료 신호 전달
            audio_q.put_nowait({"type": "close"}) 
        except Exception:
            pass
        
        try:
            await sender_task
        except Exception:
            pass

        try:
            if stt_thread.is_alive():
                stt_thread.join(timeout=0.5)
        except Exception:
            pass

        with sessions_lock:
            sessions.pop(internal_session_id, None)

        try:
            await ws.close(code=1000)
        except Exception:
            pass


# -----------------------------
# Health check
# -----------------------------
@app.get("/api/test")
async def test_request():
    return {"result": "Hi, there"}
