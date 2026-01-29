# main.py
import asyncio
import threading
import queue
import uuid
from dataclasses import dataclass
from contextlib import asynccontextmanager

from fastapi import FastAPI, WebSocket, WebSocketDisconnect

from stt_process import stt_processing_thread
# (선택) 모델 프리로드 하고 싶으면:
# from stt_whisper import get_asr_pipe

@dataclass
class Session:
    session_id: str
    audio_queue: "queue.Queue[bytes]"
    transcription_queue: "queue.Queue[dict]"
    stop_event: threading.Event
    stt_thread: threading.Thread
    sender_task: asyncio.Task


sessions_lock = threading.Lock()
sessions: dict[str, Session] = {}


async def session_sender(ws: WebSocket, trans_q: "queue.Queue[dict]", stop_event: threading.Event):
    """특정 세션의 transcription_queue 결과만 해당 websocket으로 전송"""
    try:
        while not stop_event.is_set():
            await asyncio.sleep(0.01)
            try:
                msg = trans_q.get_nowait()
            except queue.Empty:
                continue

            await ws.send_json(msg)
            trans_q.task_done()

    except asyncio.CancelledError:
        return
    except Exception:
        return


@asynccontextmanager
async def lifespan(app: FastAPI):
    # =========================
    # Startup
    # =========================
    # (선택) 첫 연결 지연 줄이려면 모델 프리로드
    # get_asr_pipe(language="ko")
    yield

    # =========================
    # Shutdown
    # =========================
    # 서버 종료 시 모든 세션 정리
    with sessions_lock:
        for sess in sessions.values():
            sess.stop_event.set()
            try:
                sess.sender_task.cancel()
            except Exception:
                pass
        sessions.clear()


app = FastAPI(lifespan=lifespan)


@app.websocket("/ws/stt")
async def websocket_endpoint(ws: WebSocket):
    await ws.accept()

    session_id = str(uuid.uuid4())
    audio_q: "queue.Queue[bytes]" = queue.Queue(maxsize=200)
    trans_q: "queue.Queue[dict]" = queue.Queue(maxsize=200)
    stop_event = threading.Event()

    # 세션 전용 STT 스레드
    stt_thread = threading.Thread(
        target=stt_processing_thread,
        args=(audio_q, trans_q, stop_event, "ko"),
        daemon=True,
    )
    stt_thread.start()

    sender_task = asyncio.create_task(session_sender(ws, trans_q, stop_event))

    with sessions_lock:
        sessions[session_id] = Session(
            session_id=session_id,
            audio_queue=audio_q,
            transcription_queue=trans_q,
            stop_event=stop_event,
            stt_thread=stt_thread,
            sender_task=sender_task,
        )

    # 디버깅 편의(선택)
    await ws.send_json({"type": "session", "session_id": session_id})

    try:
        while True:
            data = await ws.receive_bytes()

            # 세션 큐에만 적재 (드롭 정책)
            try:
                audio_q.put_nowait(data)
            except queue.Full:
                # 오래된 chunk 1개 drop 후 최신 우선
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
