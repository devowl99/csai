# stt.py
import subprocess
from typing import Optional
import numpy as np
import time
import queue
from stt.stt_whisper import get_asr_pipe
from silero_vad import load_silero_vad, VADIterator  


from config import AUDIO
import threading    

_model_lock = threading.Lock()


def safe_print(*args):
    try:
        print(*args)
    except UnicodeEncodeError:
        # 콘솔 인코딩(cp949)에서 깨지는 경우를 대비
        msg = " ".join(str(a) for a in args)
        print(msg.encode("utf-8", "backslashreplace").decode("utf-8", "ignore"))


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

class FFmpegWebmToPCM16:
    def __init__(self, sample_rate: int):
        self.sr = sample_rate
        self._pcm_q: "queue.Queue[bytes]" = queue.Queue(maxsize=200)
        self._stop = threading.Event()

        cmd = [
            "ffmpeg",
            "-hide_banner",
            "-loglevel", "error",
            "-i", "pipe:0",
            "-ac", "1",
            "-ar", str(self.sr),
            "-f", "s16le",
            "pipe:1",
        ]
        self.p = subprocess.Popen(
            cmd,
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            bufsize=0,
        )

        self._reader = threading.Thread(target=self._read_stdout, daemon=True)
        self._reader.start()

    def _read_stdout(self):
        try:
            while not self._stop.is_set():
                if self.p.stdout is None:
                    break
                b = self.p.stdout.read(4096)
                if not b:
                    break
                try:
                    self._pcm_q.put_nowait(b)
                except queue.Full:
                    # drop oldest
                    try:
                        _ = self._pcm_q.get_nowait()
                        self._pcm_q.task_done()
                    except queue.Empty:
                        pass
        except Exception:
            pass

    def push_webm(self, webm_bytes: bytes):
        if self.p.stdin is None:
            return
        try:
            self.p.stdin.write(webm_bytes)
        except Exception:
            pass

    def pop_pcm(self, timeout: float = 0.0) -> bytes:
        try:
            return self._pcm_q.get(timeout=timeout)
        except queue.Empty:
            return b""

    def close(self):
        self._stop.set()
        try:
            if self.p.stdin:
                self.p.stdin.close()
        except Exception:
            pass
        try:
            self.p.terminate()
        except Exception:
            pass



# ----------------------------
# 4) STT 처리 스레드
# ----------------------------
def stt_processing_thread(audio_queue, transcription_queue, stop_event, language="ko"):
    pipe = get_asr_pipe(language=language)

    vad_model = load_silero_vad()
    try:
        vad_model = vad_model.float().to("cpu")
    except Exception:
        pass
    vad_iter = VADIterator(vad_model, sampling_rate=AUDIO.sample_rate)

    sr = AUDIO.sample_rate
    win = 512

    decoder = FFmpegWebmToPCM16(sample_rate=sr)

    in_speech = False
    utter = []
    prepad_sec = 0.12
    postpad_sec = 0.18
    prepad_samples = int(sr * prepad_sec)
    postpad_windows = int(np.ceil((sr * postpad_sec) / win))
    prepad_buf = np.zeros((0,), dtype=np.float32)
    max_utter_samples = int(sr * AUDIO.max_utter_seconds)
    postpad_left = 0

    pcm_buf = bytearray()  # ✅ stdout에서 오는 pcm 누적(윈도우 4096 단위라 프레임 정렬 필요)

    try:
        while True:
            # 1) webm 입력 받기
            try:
                item = audio_queue.get(timeout=0.05)
                audio_queue.task_done()
            except queue.Empty:
                item = None

            if item is None:
                # sentinel or timeout → decoder에서 pcm만 더 빼볼 기회
                if stop_event.is_set():
                    # decoder close 전에 남은 pcm drain
                    pass
            else:
                # sentinel(None)은 main에서 넣을 수 있음
                if item is None:
                    stop_event.set()
                else:
                    decoder.push_webm(item)

            # 2) pcm drain
            pcm = decoder.pop_pcm(timeout=0.0)
            if pcm:
                pcm_buf.extend(pcm)

            # 3) pcm_buf를 win 단위 float32로 처리
            # pcm16 frame = 2 bytes/sample
            bytes_per_win = win * 2
            while len(pcm_buf) >= bytes_per_win:
                frame = bytes(pcm_buf[:bytes_per_win])
                del pcm_buf[:bytes_per_win]

                chunk = pcm16_to_float32(frame)  # (win,)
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
                        _finalize_utter(pipe, utter, transcription_queue, language, sr)
                        in_speech = False
                        utter = []
                        postpad_left = 0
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

            # 4) 종료 조건: stop_event + audio_queue 비었고 + pcm_buf도 거의 비면 flush
            if stop_event.is_set():
                # decoder가 더 이상 안 나오면 마감
                if not pcm and len(pcm_buf) < bytes_per_win:
                    if utter:
                        _finalize_utter(pipe, utter, transcription_queue, language, sr)
                    break

    except Exception as e:
        transcription_queue.put({"type": "error", "message": f"STT thread error: {repr(e)}", "ts": time.time()})
    finally:
        decoder.close()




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

    safe_print("[STT RESULT]", text)
    if text:
        print("[DEBUG] put transcript to trans_q")
        transcription_queue.put({
            "type": "transcript",
            "text": text,
            "lang": language,
            "ts": time.time(),
        })
