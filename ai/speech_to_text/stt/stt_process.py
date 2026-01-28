# stt.py
import subprocess
import numpy as np
import time
import queue
from stt.stt_whisper import get_asr_pipe
from silero_vad import load_silero_vad, VADIterator  


from config import AUDIO, WHISPER
import threading    

_model_lock = threading.Lock()



# ----------------------------
# 1) ffmpeg: webm(bytes) -> pcm_s16le(bytes)
# ----------------------------
def decode_webm_to_pcm16(webm_bytes: bytes, sample_rate: int) -> bytes:
    """
    브라우저 MediaRecorder(webm/opus) chunk를 ffmpeg로 디코드해서
    16kHz mono PCM s16le(raw)로 변환.
    """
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
    p = subprocess.run(
        cmd,
        input=webm_bytes,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        check=False,
    )
    if p.returncode != 0 or not p.stdout:
        # 디코드 실패
        print("[FFMPEG FAIL]", p.returncode, p.stderr.decode("utf-8", errors="ignore")[:500])   
        return b""
    return p.stdout


def pcm16_to_float32(pcm16: bytes) -> np.ndarray:
    """raw s16le bytes -> float32 mono numpy [-1, 1]"""
    if not pcm16:
        return np.zeros((0,), dtype=np.float32)
    audio_i16 = np.frombuffer(pcm16, dtype=np.int16)
    audio_f32 = (audio_i16.astype(np.float32) / 32768.0)
    return audio_f32


# ----------------------------
# 2) VAD 유틸: 30ms frame 단위 speech 판정
# ----------------------------
# class VADSegmenter:
#     def __init__(self, sample_rate: int, frame_ms: int, aggressiveness: int):
#         self.sr = sample_rate
#         self.frame_ms = frame_ms
#         self.vad = webrtcvad.Vad(aggressiveness)
#         self.frame_size = int(self.sr * (self.frame_ms / 1000.0))  # samples
#         self.byte_per_frame = self.frame_size * 2  # int16 -> 2 bytes

#         self._pcm16_buffer = bytearray()

#     def push_pcm16(self, pcm16: bytes):
#         self._pcm16_buffer.extend(pcm16)

#     def pop_frames(self):
#         """
#         내부 버퍼에서 30ms 단위 프레임을 꺼내 (frame_bytes, is_speech) 생성기로 반환
#         """
#         while len(self._pcm16_buffer) >= self.byte_per_frame:
#             frame = bytes(self._pcm16_buffer[: self.byte_per_frame])
#             del self._pcm16_buffer[: self.byte_per_frame]
#             is_sp = self.vad.is_speech(frame, self.sr)
#             yield frame, is_sp


# ----------------------------
# 3) Whisper 로컬 모델 로딩
# ----------------------------
# def load_whisper_model() -> WhisperModel:
#     """
#     faster-whisper: 로컬에서 Whisper 실행 (CTranslate2 기반)
#     """
#     model = WhisperModel(
#         WHISPER.model_size,
#         device=WHISPER.device,
#         compute_type=WHISPER.compute_type,
#     )
#     return model


# ----------------------------
# 4) STT 처리 스레드
# ----------------------------
def stt_processing_thread(
    audio_queue: "queue.Queue[bytes]",
    transcription_queue: "queue.Queue[dict]",
    stop_event,
    language: str = "ko",
):
    pipe = get_asr_pipe(language=language)

    vad_model = load_silero_vad()
    vad_iter = VADIterator(vad_model, sampling_rate=AUDIO.sample_rate)

    win = 512
    sr = AUDIO.sample_rate

    in_speech = False
    utter = []  # list[np.float32]
    prepad_sec = 0.12
    postpad_sec = 0.18
    prepad_samples = int(sr * prepad_sec)
    postpad_windows = int(np.ceil((sr * postpad_sec) / win))

    prepad_buf = np.zeros((0,), dtype=np.float32)

    max_utter_samples = int(sr * AUDIO.max_utter_seconds)
    postpad_left = 0

    # ✅ 입력 끊김(flush) 안전장치
    flush_seconds = getattr(AUDIO, "flush_seconds", 0.8)  # config 없으면 0.8s
    last_input_time = None

    while not stop_event.is_set():
        try:
            webm_bytes = audio_queue.get(timeout=0.5)
            last_input_time = time.time()
        except queue.Empty:
            # ✅ 입력이 끊겼는데 발화가 누적돼 있으면 강제 마감
            if in_speech and utter and last_input_time is not None:
                if (time.time() - last_input_time) >= flush_seconds:
                    _finalize_utter(pipe, utter, transcription_queue, language, sr)
                    in_speech = False
                    utter = []
                    postpad_left = 0
                    # segment 단위 reset
                    vad_iter.reset_states()
            continue

        try:
            pcm16 = decode_webm_to_pcm16(webm_bytes, sr)
            if not pcm16:
                audio_queue.task_done()
                continue

            x = pcm16_to_float32(pcm16)
            if x.size == 0:
                audio_queue.task_done()
                continue

            n = (x.size // win) * win
            x = x[:n]
            if n == 0:
                audio_queue.task_done()
                continue

            for i in range(0, n, win):
                chunk = x[i:i + win]

                prepad_buf = np.concatenate([prepad_buf, chunk])
                if prepad_buf.size > prepad_samples:
                    prepad_buf = prepad_buf[-prepad_samples:]

                ev = vad_iter(chunk, return_seconds=False)

                if not in_speech:
                    if ev and "start" in ev:
                        in_speech = True
                        utter = [prepad_buf.copy(), chunk]
                        postpad_left = 0
                else:
                    utter.append(chunk)

                    total = sum(u.size for u in utter)
                    if total >= max_utter_samples:
                        postpad_left = 0
                        _finalize_utter(pipe, utter, transcription_queue, language, sr)
                        in_speech = False
                        utter = []
                        vad_iter.reset_states()
                        continue

                    if ev and "end" in ev:
                        postpad_left = postpad_windows

                    if postpad_left > 0:
                        postpad_left -= 1
                        if postpad_left == 0:
                            _finalize_utter(pipe, utter, transcription_queue, language, sr)
                            in_speech = False
                            utter = []
                            vad_iter.reset_states()

            audio_queue.task_done()

        except Exception as e:
            transcription_queue.put({
                "type": "error",
                "message": f"STT thread error: {repr(e)}",
                "ts": time.time(),
            })
            audio_queue.task_done()


def _finalize_utter(pipe, utter_chunks, transcription_queue, language, sr):
    print("[DEBUG] finalize utter")

    utter_f32 = np.concatenate(utter_chunks).astype(np.float32, copy=False)
    utter_len_sec = utter_f32.size / sr

    if utter_len_sec < AUDIO.min_utter_seconds:
        return

    inp = {"array": utter_f32, "sampling_rate": sr}

    # ✅ 모델 동시 호출 보호
    with _model_lock:
        out = pipe(inp)

    text = (out.get("text") or "").strip()

    print("[STT RESULT]", text)
    if text:
        transcription_queue.put({
            "type": "transcript",
            "text": text,
            "lang": language,
            "ts": time.time(),
        })
