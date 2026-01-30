# stt_whisper.py
import torch
from transformers import AutoModelForSpeechSeq2Seq, AutoProcessor, pipeline

_ASR_PIPE = None

def get_asr_pipe(language: str = "ko"):
    global _ASR_PIPE
    if _ASR_PIPE is not None:
        return _ASR_PIPE

    device = "cuda:0" if torch.cuda.is_available() else "cpu"
    torch_dtype = torch.float16 if torch.cuda.is_available() else torch.float32

    model_id = "openai/whisper-medium"
    # model_id = "seastar105/whisper-medium-komixv2"

    model = AutoModelForSpeechSeq2Seq.from_pretrained(
        model_id,
        torch_dtype=torch_dtype,          # ✅ cuda면 float16
        low_cpu_mem_usage=True,
    ).to(device)

    processor = AutoProcessor.from_pretrained(model_id)

    # ✅ 우리는 VAD로 segment 만들어서 넣으니까 chunking은 끄는 걸 권장
    # (원하면 chunk_length_s를 유지해도 되지만, 지연이 늘 수 있음)
    _ASR_PIPE = pipeline(
        "automatic-speech-recognition",
        model=model,
        tokenizer=processor.tokenizer,
        feature_extractor=processor.feature_extractor,
        # chunk_length_s=30,   # ⛔ 스트리밍 segment 기반이면 보통 끄는 게 낫다
        batch_size=8,         # GPU면 8~16, CPU면 1~2 권장
        torch_dtype=torch_dtype,
        generate_kwargs={
            "language": language,
            "task": "transcribe",
        },
        device=device,
    )
    return _ASR_PIPE
