# stt_whisper.py
import os
import threading
import torch
from transformers import AutoModelForSpeechSeq2Seq, AutoProcessor, pipeline

_ASR_PIPES: dict[str, object] = {}
_ASR_LOCK = threading.Lock()

def get_asr_pipe(language: str = "ko"):
    # ✅ language별 캐시 (필요없으면 language 무시하고 단일로 해도 됨)
    with _ASR_LOCK:
        if language in _ASR_PIPES:
            return _ASR_PIPES[language]

        use_cuda = torch.cuda.is_available()
        device_str = "cuda:0" if use_cuda else "cpu"
        pipe_device = 0 if use_cuda else -1
        dtype = torch.float16 if use_cuda else torch.float32

        model_id = os.getenv("WHISPER_MODEL_ID", "openai/whisper-medium")

        # ✅ 레이스 방지: 로드 전체가 락 안에서 실행됨
        model = AutoModelForSpeechSeq2Seq.from_pretrained(
            model_id,
            dtype=dtype,                 # ✅ torch_dtype 말고 dtype
            low_cpu_mem_usage=False,     # ✅ meta 경로 회피
            device_map=None,             # ✅ auto 금지
        )

        # ✅ 여기까지 락 안에서 진행 (중요)
        model.to(device_str)

        processor = AutoProcessor.from_pretrained(model_id)

        asr = pipeline(
            "automatic-speech-recognition",
            model=model,
            tokenizer=processor.tokenizer,
            feature_extractor=processor.feature_extractor,
            batch_size=8 if use_cuda else 1,
            device=pipe_device,
            generate_kwargs={"language": language, "task": "transcribe"},
            # ⚠ pipeline 쪽 warning은 버전에 따라 남을 수 있음(기능엔 영향 없음)
        )

        _ASR_PIPES[language] = asr
        return asr
