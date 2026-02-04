import os
import re
from collections import Counter
import json

import pandas as pd
import torch
from torch.utils.data import DataLoader
from datasets import Dataset
from transformers import (
    AutoTokenizer,
    AutoModelForSeq2SeqLM,
    DataCollatorForSeq2Seq,
)
from tqdm import tqdm


# =========================
# Config
# =========================
VALID_CSV = "data/valid_summarization.csv"
# MODEL_NAME = "lcw99/t5-large-korean-text-summary"
# MODEL_NAME = "psyche/KoT5-summarization"
MODEL_NAME = "lcw99/t5-base-korean-text-summary"
SAMPLE_SIZE = 100
RESULT_PATH = f"results/{MODEL_NAME}_sample{SAMPLE_SIZE}_metrics.json"

os.makedirs(os.path.dirname(RESULT_PATH), exist_ok=True)

DEVICE = "cuda" if torch.cuda.is_available() else "cpu"

BATCH_SIZE = 2
MAX_SOURCE_LENGTH = 512
MAX_NEW_TOKENS = 128
NUM_BEAMS = 4

# 모델에 따라 'summarize:' 프롬프트가 도움될 수도 있음
USE_T5_PREFIX = False
T5_PREFIX = "summarize: "

# 텍스트 정리(학습/평가에 방해되는 공백 처리)
NORMALIZE_SPACES = True
_space_re = re.compile(r"\s+")


# =========================
# Utils: normalization
# =========================
def norm_text(s: str) -> str:
    if s is None:
        return ""
    s = str(s).strip()
    if NORMALIZE_SPACES:
        s = _space_re.sub(" ", s).strip()
    return s


# =========================
# Utils: ROUGE-N (1/2/3)
# =========================
def _ngrams(tokens, n: int):
    if n <= 0:
        return []
    return [tuple(tokens[i : i + n]) for i in range(len(tokens) - n + 1)]


def rouge_n_scores(pred: str, ref: str, n: int):
    """
    ROUGE-N: whitespace token 기반 n-gram overlap
    returns: (precision, recall, f1)
    """
    pred_tokens = pred.split()
    ref_tokens = ref.split()

    pred_ngrams = Counter(_ngrams(pred_tokens, n))
    ref_ngrams = Counter(_ngrams(ref_tokens, n))

    if len(pred_ngrams) == 0 and len(ref_ngrams) == 0:
        return 1.0, 1.0, 1.0
    if len(pred_ngrams) == 0 or len(ref_ngrams) == 0:
        return 0.0, 0.0, 0.0

    overlap = sum((pred_ngrams & ref_ngrams).values())
    pred_total = sum(pred_ngrams.values())
    ref_total = sum(ref_ngrams.values())

    precision = overlap / pred_total if pred_total > 0 else 0.0
    recall = overlap / ref_total if ref_total > 0 else 0.0
    f1 = (2 * precision * recall / (precision + recall)) if (precision + recall) > 0 else 0.0
    return precision, recall, f1


def average_rouge(preds, refs):
    r1p = r1r = r1f = 0.0
    r2p = r2r = r2f = 0.0
    r3p = r3r = r3f = 0.0

    for pred, ref in zip(preds, refs):
        p, r, f = rouge_n_scores(pred, ref, 1)
        r1p += p; r1r += r; r1f += f

        p, r, f = rouge_n_scores(pred, ref, 2)
        r2p += p; r2r += r; r2f += f

        p, r, f = rouge_n_scores(pred, ref, 3)
        r3p += p; r3r += r; r3f += f

    n = max(1, len(preds))
    return {
        "rouge1_precision": r1p / n,
        "rouge1_recall":    r1r / n,
        "rouge1_f1":        r1f / n,
        "rouge2_precision": r2p / n,
        "rouge2_recall":    r2r / n,
        "rouge2_f1":        r2f / n,
        "rouge3_precision": r3p / n,
        "rouge3_recall":    r3r / n,
        "rouge3_f1":        r3f / n,
    }


# =========================
# Main
# =========================
@torch.no_grad()
def main():
    # 1) Load CSV
    if not os.path.exists(VALID_CSV):
        raise FileNotFoundError(f"Missing: {VALID_CSV}")

    df = pd.read_csv(VALID_CSV)[:SAMPLE_SIZE]

    # 필수 컬럼 체크
    required = {"source", "target"}
    if not required.issubset(set(df.columns)):
        raise ValueError(f"{VALID_CSV} must contain columns: {sorted(required)}")

    df["source"] = df["source"].apply(norm_text)
    df["target"] = df["target"].apply(norm_text)

    df = df[(df["source"].str.len() > 0) & (df["target"].str.len() > 0)].reset_index(drop=True)
    if len(df) == 0:
        raise RuntimeError("No valid rows after filtering empty source/target.")

    # refs는 따로 들고 간다 (✅ collator에 문자열 안 들어가게)
    refs_texts = df["target"].tolist()

    # 2) Build dataset (source만 포함)
    ds = Dataset.from_pandas(df[["source"]])

    # 3) Load model/tokenizer
    tokenizer = AutoTokenizer.from_pretrained(MODEL_NAME)
    model = AutoModelForSeq2SeqLM.from_pretrained(MODEL_NAME).to(DEVICE)
    model.eval()

    # 4) Tokenize (✅ source 문자열 컬럼 제거)
    def tokenize_fn(batch):
        sources = batch["source"]
        if USE_T5_PREFIX:
            sources = [T5_PREFIX + s for s in sources]
        return tokenizer(
            sources,
            truncation=True,
            max_length=MAX_SOURCE_LENGTH,
        )

    ds_tok = ds.map(tokenize_fn, batched=True, remove_columns=["source"])

    print("Device:", DEVICE)
    print("Model:", MODEL_NAME)
    print("Tokenized columns:", ds_tok.column_names)  # input_ids / attention_mask
    print("Valid size:", len(ds_tok))

    # 5) DataLoader
    collator = DataCollatorForSeq2Seq(tokenizer=tokenizer, model=model, return_tensors="pt")
    dl = DataLoader(ds_tok, batch_size=BATCH_SIZE, shuffle=False, collate_fn=collator)

    # 6) Generate predictions
    preds_texts = []
    for batch in tqdm(dl, desc="Generating"):
        input_ids = batch["input_ids"].to(DEVICE)
        attention_mask = batch["attention_mask"].to(DEVICE)

        gen_ids = model.generate(
            input_ids=input_ids,
            attention_mask=attention_mask,
            num_beams=NUM_BEAMS,
            max_new_tokens=MAX_NEW_TOKENS,
            early_stopping=True,
        )

        batch_preds = tokenizer.batch_decode(gen_ids, skip_special_tokens=True)
        preds_texts.extend([norm_text(p) for p in batch_preds])

    assert len(preds_texts) == len(refs_texts), "pred/ref length mismatch"

    # 7) Score
    results = average_rouge(preds_texts, refs_texts)

    print("\n=== ROUGE (avg) ===")
    for k, v in results.items():
        print(f"{k}: {v:.6f}")

        # ✅ 평균 metric 전체 저장 (meta 포함)
    meta = {
        "model": MODEL_NAME,
        "num_samples": len(df),
        "batch_size": BATCH_SIZE,
        "max_source_length": MAX_SOURCE_LENGTH,
        "max_new_tokens": MAX_NEW_TOKENS,
        "num_beams": NUM_BEAMS,
        "use_t5_prefix": USE_T5_PREFIX,
        **results,
    }

    
    with open(RESULT_PATH, "w", encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False, indent=2)

    print(f"\nSaved metrics → {RESULT_PATH}")

    # 8) Samples
    print("\n=== Sample outputs ===")
    for i in range(min(5, len(df))):
        print(f"\n[{i}] SOURCE: {df['source'].iloc[i][:160]}...")
        print(f"[{i}] REF   : {refs_texts[i]}")
        print(f"[{i}] PRED  : {preds_texts[i]}")


if __name__ == "__main__":
    main()
