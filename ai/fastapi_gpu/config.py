# config.py
from dataclasses import dataclass
import threading

@dataclass(frozen=True)
class AudioConfig:
    sample_rate: int = 16000           # STT 표준 16k
    channels: int = 1                  # mono
    chunk_seconds_hint: float = 2.0    # 프론트 chunk 길이(참고)
    vad_frame_ms: int = 30             # webrtcvad는 10/20/30ms만 지원
    vad_aggressiveness: int = 2        # 0~3 (높을수록 공격적)
    silence_seconds: float = 0.6       # 이만큼 무음이면 segment 종료
    min_utter_seconds: float = 0.5     # 너무 짧은 발화 제거
    max_utter_seconds: float = 15.0    # 너무 긴 발화는 강제 컷(안전장치)

@dataclass(frozen=True)
class WhisperConfig:
    model_size: str = "small"          # tiny/base/small/medium/large-v3 등
    device: str = "auto"               # "cpu" or "cuda" or "auto"
    compute_type: str = "auto"         # cuda면 "float16" 추천, cpu면 "int8" 등

AUDIO = AudioConfig()
WHISPER = WhisperConfig()

# 연결된 WebSocket 클라이언트 관리
clients_lock = threading.Lock()
websocket_clients = set()
