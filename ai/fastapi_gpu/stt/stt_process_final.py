# stt/stt_process_final.py
import time
import queue
import threading
from typing import Any, Optional, Dict, Tuple, List

import numpy as np

from stt.stt_whisper import get_asr_pipe
from silero_vad import load_silero_vad, VADIterator
from config import AUDIO
import subprocess
from gpu_lock import GPU_SEMA

# =========================
# VAD metrics config
# =========================
PAUSE_MIN_S = 1.5  # "n초 이상의 정적"에서 n (원하면 0.8~1.5 조절)


def decode_webm_to_pcm16(webm_bytes: bytes, sample_rate: int) -> bytes:
    cmd = [
        "ffmpeg",
        "-hide_banner",
        "-loglevel", "error",
        "-i", "pipe:0",
        "-ac", "1",
        "-ar", str(sample_rate),
        "-f", "s16le",
        "pipe:1",
    ]
    p = subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    out, err = p.communicate(webm_bytes)
    if p.returncode != 0:
        raise RuntimeError(f"ffmpeg decode failed: {err.decode('utf-8', 'ignore')}")
    return out


def pcm16_bytes_to_float32(pcm16: bytes) -> np.ndarray:
    return np.frombuffer(pcm16, dtype=np.int16).astype(np.float32) / 32768.0


def _now_iso() -> str:
    from datetime import datetime
    return datetime.utcnow().isoformat(timespec="milliseconds") + "Z"


def stt_processing_thread(
    audio_q: "queue.Queue[Any]",
    trans_q: "queue.Queue[dict]",
    stop_event: threading.Event,
    lang: str = "ko",
):
    """
    audio_q message protocol:
      - {"type":"audio","data": bytes}      : webm chunk
      - {"type":"set_order","order": int}  : 현재 질문 order 지정
      - {"type":"drain","order": int}      : 질문 종료 배리어 (stop 직후 main에서 enqueue)
      - {"type":"reset"}                   : (선택) 상태만 리셋
      - {"type":"close"}                   : 세션 종료
      - (backward compat) bytes            : audio chunk
      - (backward compat) None             : close
    """
    sample_rate = getattr(AUDIO, "SAMPLE_RATE", 16000)

    asr = get_asr_pipe(lang)
    vad_model = load_silero_vad()

    # order -> dict(state)
    vad_state: Dict[int, dict] = {}

    current_order: Optional[int] = None
    accept_audio = False  # ✅ set_order 받기 전엔 audio 버림
    last_emit_ts = 0.0

    # ✅ 환경 튜닝 값 (상단에 두는 걸 추천)
    RMS_SILENCE_TH = 0.008   # 0.006~0.012 사이에서 튜닝
    FORCE_END_MS   = 350     # 이만큼 무음 지속되면 강제 end

    def _get_state(order: int) -> dict:
        st = vad_state.get(order)
        if st is None:
            st = {
                "vad_iter": VADIterator(
                                vad_model,
                                sampling_rate=sample_rate,          # 꼭 명시
                                threshold=0.65,                     # ↑ 올릴수록 "말"로 덜 잡음 (0.6~0.75 사이 튜닝)
                                min_silence_duration_ms=250,        # end 판정에 필요한 최소 무음
                                speech_pad_ms=120,                  # 경계부 패딩(너무 크면 silence가 줄어듦)
                            ),
                "t_sec": 0.0,        # total processed audio seconds (for this order)
                "open_start": None,  # current speech segment start time (sec) if open
                "segments": [],      # list[(start_sec, end_sec)]
                "silence_run_ms": 0.0,
            }
            vad_state[order] = st
        return st

    def reset_state_for(order: Optional[int]):
        if not isinstance(order, int):
            return
        st = _get_state(order)
        try:
            st["vad_iter"].reset_states()
        except Exception:
            st["vad_iter"] = VADIterator(
                                vad_model,
                                sampling_rate=sample_rate,          # 꼭 명시
                                threshold=0.65,                     # ↑ 올릴수록 "말"로 덜 잡음 (0.6~0.75 사이 튜닝)
                                min_silence_duration_ms=250,        # end 판정에 필요한 최소 무음
                                speech_pad_ms=120,                  # 경계부 패딩(너무 크면 silence가 줄어듦)
                            )
        st["t_sec"] = 0.0
        st["open_start"] = None
        st["segments"] = []

    def emit_transcript(text: str, order: Optional[int]):
        nonlocal last_emit_ts
        text = (text or "").strip()
        if not text:
            return
        now = time.time()
        # (필요하면 throttle 로직 넣어도 되지만 지금은 그대로)
        last_emit_ts = now

        payload = {"type": "transcript", "ts": _now_iso(), "text": text}
        if isinstance(order, int):
            payload["order"] = order
        trans_q.put(payload)

    def emit_segment_end(order: int):
        trans_q.put({"type": "segment_end", "order": int(order), "ts": _now_iso()})

    def emit_vad_metrics(order: int, pause_count: int, silence_ratio: float):
        trans_q.put({
            "type": "vad_metrics",
            "order": int(order),
            "pause_count": int(pause_count),
            "silence_ratio": float(silence_ratio),
            "pause_min_s": float(PAUSE_MIN_S),
            "ts": _now_iso(),
        })

    def _update_vad_metrics(order: int, audio: np.ndarray):
        st = _get_state(order)
        vad_iter: VADIterator = st["vad_iter"]

        dur = float(len(audio)) / float(sample_rate)
        st["t_sec"] = float(st["t_sec"]) + dur

        # -----------------------------
        # ✅ 1) RMS 기반 무음 누적 (강제 end 안전장치)
        # -----------------------------
        dur_ms = dur * 1000.0
        rms = float(np.sqrt(np.mean(audio * audio) + 1e-12))

        if rms < RMS_SILENCE_TH:
            st["silence_run_ms"] = float(st.get("silence_run_ms", 0.0)) + dur_ms
        else:
            st["silence_run_ms"] = 0.0

        # -----------------------------
        # ✅ 2) Silero VAD 이벤트 처리
        # -----------------------------
        try:
            ev = vad_iter(audio, return_seconds=True)
        except Exception:
            ev = None

        if ev:
            if "start" in ev:
                if st["open_start"] is None:
                    st["open_start"] = float(ev["start"])
                    st["silence_run_ms"] = 0.0  # 발화 시작하면 무음 누적 리셋

            if "end" in ev:
                if st["open_start"] is not None:
                    s = float(st["open_start"])
                    e = float(ev["end"])
                    if e > s:
                        st["segments"].append((s, e))
                    st["open_start"] = None
                    st["silence_run_ms"] = 0.0

        # -----------------------------
        # ✅ 3) VAD가 end를 못 내는 경우 대비: 강제 end
        # -----------------------------
        if st["open_start"] is not None and float(st.get("silence_run_ms", 0.0)) >= FORCE_END_MS:
            s = float(st["open_start"])
            e = float(st["t_sec"])
            if e > s:
                st["segments"].append((s, e))
            st["open_start"] = None
            st["silence_run_ms"] = 0.0

    def _finalize_and_compute(order: int) -> Tuple[int, float]:
        st = _get_state(order)
        segs: List[Tuple[float, float]] = list(st["segments"])

        # close open seg at end
        if st["open_start"] is not None:
            s = float(st["open_start"])
            e = float(st["t_sec"])
            if e > s:
                segs.append((s, e))
            st["open_start"] = None

        if not segs:
            return 0, 0.0

        segs.sort(key=lambda x: x[0])
        merged: List[Tuple[float, float]] = []
        for s, e in segs:
            if not merged:
                merged.append((s, e))
                continue
            ps, pe = merged[-1]
            if s <= pe:
                merged[-1] = (ps, max(pe, e))
            else:
                merged.append((s, e))

        first = merged[0][0]
        last = merged[-1][1]
        total_window = max(0.0, last - first)
        if total_window <= 1e-6:
            return 0, 0.0

        speech_time = sum((e - s) for s, e in merged)
        non_speech_time = max(0.0, total_window - speech_time)
        silence_ratio = non_speech_time / total_window

        pause_count = 0
        for i in range(len(merged) - 1):
            gap = merged[i + 1][0] - merged[i][1]
            if gap >= PAUSE_MIN_S:
                pause_count += 1

        return pause_count, silence_ratio

    def process_one_audio(webm: bytes):
        if not webm:
            return
        try:
            pcm16 = decode_webm_to_pcm16(webm, sample_rate=sample_rate)
            audio = pcm16_bytes_to_float32(pcm16)
        except Exception:
            return

        # VAD metrics
        if isinstance(current_order, int):
            _update_vad_metrics(current_order, audio)

        # ASR
        try:
            with GPU_SEMA:
                out = asr(audio)
            text = out.get("text") if isinstance(out, dict) else str(out)
            emit_transcript(text or "", current_order)
        except RuntimeError as e:
            if "CUDA out of memory" in str(e):
                trans_q.put({"type": "error", "where": "asr", "msg": "cuda_oom", "ts": _now_iso()})
        except Exception:
            return

    while not stop_event.is_set():
        try:
            msg = audio_q.get(timeout=0.05)
        except queue.Empty:
            continue

        try:
            # backward compat
            if msg is None:
                msg = {"type": "close"}
            elif isinstance(msg, (bytes, bytearray)):
                msg = {"type": "audio", "data": bytes(msg)}
            elif not isinstance(msg, dict):
                continue

            mtype = msg.get("type")

            if mtype == "close":
                break

            # ✅ 질문 시작
            if mtype == "set_order":
                o = msg.get("order")
                if isinstance(o, int):
                    current_order = o
                    reset_state_for(o)     # 질문 시작마다 state fresh
                    accept_audio = True
                continue

            # (옵션) 그냥 상태 리셋만
            if mtype == "reset":
                reset_state_for(current_order)
                continue

            # ✅ drain = "여기까지(=drain 이전 enqueue된 audio) 처리 완료" 배리어
            if mtype == "drain":
                order = msg.get("order")
                if not isinstance(order, int):
                    order = current_order if isinstance(current_order, int) else 0

                # 1) VAD metric finalize + emit
                try:
                    pause_count, silence_ratio = _finalize_and_compute(int(order))
                    emit_vad_metrics(int(order), pause_count, silence_ratio)
                except Exception:
                    pass

                # 2) segment_end emit (main 쪽에서 이걸 기다리면 "완전 flush" 보장)
                try:
                    emit_segment_end(int(order))
                except Exception:
                    pass

                # 3) 다음 질문 전까지 audio는 버림 (stop 이후 stray chunk 방지)
                accept_audio = False
                current_order = None

                # 4) 상태 정리
                reset_state_for(int(order))
                continue

            # ✅ audio
            if mtype == "audio":
                if not accept_audio:
                    # stop 이후 stray audio는 버린다
                    continue
                process_one_audio(msg.get("data") or b"")
                continue

            # 그 외는 무시
            continue

        finally:
            try:
                audio_q.task_done()
            except Exception:
                pass

    # thread end
    return
