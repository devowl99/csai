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
import binascii

def _hex(b: bytes, n=32) -> str:
    return binascii.hexlify(b[:n]).decode()

# =========================
# VAD metrics config
# =========================
PAUSE_MIN_S = 1.0  # "n초 이상의 정적"에서 n (원하면 0.8~1.5 조절)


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
    try:
        p = subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        out, err = p.communicate(webm_bytes)
    except Exception as e:
        # 여기서 원인 확정
        print("[FFMPEG] EXCEPTION:", repr(e))
        raise  # 원인을 숨기지 말고 그대로 올려라

    if p.returncode != 0:
        msg = err.decode("utf-8", "ignore")
        print("[FFMPEG] STDERR:", msg)
        raise RuntimeError(f"ffmpeg decode failed rc={p.returncode}: {msg}")

    if not out:
        raise RuntimeError("ffmpeg decode produced empty pcm output")

    return out


def pcm16_bytes_to_float32(pcm16: bytes) -> np.ndarray:
    try:
        data = np.frombuffer(pcm16, dtype=np.int16).astype(np.float32) / 32768.
    except:
        print("CANNOT CONVERT BYTES TO FLOAT")
    return data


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
                "vad_buf": np.zeros((0,), dtype=np.float32),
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
        st["silence_run_ms"] = 0.0
        st["vad_buf"] = np.zeros((0,), dtype=np.float32)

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

        # 시간 누적(전체 chunk 길이는 누적해도 됨)
        dur = float(len(audio)) / float(sample_rate)
        st["t_sec"] = float(st["t_sec"]) + dur

        # RMS 강제 end용 무음 누적(전체 chunk 기준)
        dur_ms = dur * 1000.0
        rms = float(np.sqrt(np.mean(audio * audio) + 1e-12))
        if rms < RMS_SILENCE_TH:
            st["silence_run_ms"] = float(st.get("silence_run_ms", 0.0)) + dur_ms
        else:
            st["silence_run_ms"] = 0.0

        # ✅ 핵심: Silero는 512(16k)/256(8k) 샘플만 받는다
        frame = 512 if sample_rate == 16000 else 256

        # ✅ 프레임 경계 맞추기 위해 버퍼에 누적
        buf = st.get("vad_buf")
        if buf is None:
            buf = np.zeros((0,), dtype=np.float32)

        buf = np.concatenate([buf, audio.astype(np.float32, copy=False)], axis=0)

        # ✅ 512 단위로 잘라서 순차 feed
        i = 0
        n = len(buf)
        while i + frame <= n:
            x = buf[i:i+frame]
            i += frame

            try:
                ev = vad_iter(x, return_seconds=True)
            except Exception:
                ev = None

            if not ev:
                continue

            if "start" in ev and st["open_start"] is None:
                st["open_start"] = float(ev["start"])
                st["silence_run_ms"] = 0.0

            if "end" in ev and st["open_start"] is not None:
                s = float(st["open_start"])
                e = float(ev["end"])
                if e > s:
                    st["segments"].append((s, e))
                st["open_start"] = None
                st["silence_run_ms"] = 0.0

        # ✅ 남은 꼬리는 버퍼로 보관 (다음 chunk와 이어서 처리)
        st["vad_buf"] = buf[i:]

        # ✅ 강제 end (열려있는 발화 + 무음 지속)
        if st["open_start"] is not None and float(st.get("silence_run_ms", 0.0)) >= FORCE_END_MS:
            s = float(st["open_start"])
            e = float(st["t_sec"])
            if e > s:
                st["segments"].append((s, e))
            st["open_start"] = None
            st["silence_run_ms"] = 0.0


    def _finalize_and_compute(order: int):
        st = _get_state(order)
        segs = list(st["segments"])

        # 열린 발화가 남아있으면 닫기(일단 유지)
        if st["open_start"] is not None:
            s = float(st["open_start"])
            e = float(st["t_sec"])
            if e > s:
                segs.append((s, e))
            st["open_start"] = None

        debug = {
            "t_sec": float(st["t_sec"]),
            "raw_segments": [(float(s), float(e)) for s, e in segs],
            "open_start_left": st["open_start"] is not None,
        }

        if not segs:
            return 0, 0.0, {**debug, "reason": "no_speech_segments"}

        # sort + merge
        segs.sort(key=lambda x: x[0])
        merged = []
        for s, e in segs:
            if not merged:
                merged.append([s, e])
            else:
                ps, pe = merged[-1]
                if s <= pe:
                    merged[-1][1] = max(pe, e)
                else:
                    merged.append([s, e])

        merged = [(float(s), float(e)) for s, e in merged]
        debug["merged_segments"] = merged

        first = merged[0][0]
        last = merged[-1][1]
        W = max(0.0, last - first)
        S = sum(e - s for s, e in merged)
        NS = max(0.0, W - S)
        silence_ratio = (NS / W) if W > 1e-6 else 0.0

        gaps = []
        pause_count = 0
        for i in range(len(merged) - 1):
            gap = merged[i + 1][0] - merged[i][1]
            gaps.append(float(gap))
            if gap >= PAUSE_MIN_S:
                pause_count += 1

        debug.update({
            "first": float(first),
            "last": float(last),
            "window_sec": float(W),
            "speech_sec": float(S),
            "non_speech_sec": float(NS),
            "silence_ratio": float(silence_ratio),
            "gaps_sec": gaps,
            "pause_min_s": float(PAUSE_MIN_S),
        })

        return pause_count, silence_ratio, debug


    def process_one_audio(webm: bytes):
        if not webm:
            return
        try:
            pcm16 = decode_webm_to_pcm16(webm, sample_rate=sample_rate)
            audio = pcm16_bytes_to_float32(pcm16)
            print("[REAL AUDIO DATA] : ",audio[:30])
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
            print(f"[ASR Stream] {text}")
            emit_transcript(text or "", current_order)
        except RuntimeError as e:
            if "CUDA out of memory" in str(e):
                trans_q.put({"type": "error", "where": "asr", "msg": "cuda_oom", "ts": _now_iso()})
        except Exception:
            return

    while not stop_event.is_set():
        try:
            msg = audio_q.get(timeout=0.05)
            # kind, ts, webm_bytes = msg

            # print(
            #     f"[STT] got item kind={kind} ts={ts} len={len(webm_bytes)} "
            #     f"head4={webm_bytes[:4].hex()} head32={_hex(webm_bytes, 32)} "
            #     f"audio_q_id={id(audio_q)} qsize_now={audio_q.qsize()}"
            # )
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

                accept_audio = False

                while not audio_q.empty():
                    item = audio_q.get_nowait()
                    if item.get("type") == "audio":
                        process_one_audio(item.get("data") or b"")
                    audio_q.task_done()

                # 1) VAD metric finalize + emit
                try:
                    pause_count, silence_ratio, debug = _finalize_and_compute(int(order))
                    print(f"[VAD_PRINT_TEST] order={order} pause={pause_count} ratio={silence_ratio:.3f}", flush=True)
                    emit_vad_metrics(int(order), pause_count, silence_ratio)
                    emit_segment_end(int(order)) # 이 신호가 분석기(Analyzer)를 깨웁니다.
                    print(f"[STT] Drain 완료: order={order}")
                    # print(
                    #     f"[VAD][order={order}] "
                    #     f"segments={debug.get('merged_segments')} | "
                    #     f"gaps={debug.get('gaps_sec')} | "
                    #     f"W={debug.get('window_sec'):.2f}s "
                    #     f"S={debug.get('speech_sec'):.2f}s "
                    #     f"NS={debug.get('non_speech_sec'):.2f}s "
                    #     f"ratio={silence_ratio:.3f} "
                    #     f"pause={pause_count}"
                    # )
                except Exception as e:
                    print(f"[STT] Drain 에러: {e}")

                # # 2) segment_end emit (main 쪽에서 이걸 기다리면 "완전 flush" 보장)
                # try:
                #     emit_segment_end(int(order))
                #     print(f"[STT] Drain 완료: order={order} 모든 잔여 오디오 처리됨")
                # except Exception:
                #     pass

                # # 3) 다음 질문 전까지 audio는 버림 (stop 이후 stray chunk 방지)
                # accept_audio = False
                current_order = None

                # 4) 상태 정리
                reset_state_for(int(order))
                continue

            # ✅ audio
            if mtype == "audio":
                print("[process_one_audio]")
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
