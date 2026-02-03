import os
import re
from collections import Counter
from typing import Dict, Any, List

import numpy as np
import pandas as pd
import torch
from datasets import Dataset
from transformers import (
    AutoTokenizer,
    AutoModelForSeq2SeqLM,
    DataCollatorForSeq2Seq,
    Seq2SeqTrainingArguments,
    Seq2SeqTrainer,
    TrainerCallback,
)

# =========================
# Config
# =========================
MODEL_NAME = "lcw99/t5-base-korean-text-summary"
TRAIN_CSV = "data/train_summarization.csv"
VALID_CSV = "data/valid_summarization.csv"

VALID_SAMPLE_SIZE = 300

OUTPUT_DIR = "outputs/t5-base-korean-text-summary"
MAX_SOURCE_LENGTH = 512
MAX_TARGET_LENGTH = 128

BATCH_SIZE = 2
GRAD_ACCUM = 1
LR = 8e-6
EPOCHS = 2
SEED = 42
WEIGHT_DECAY = 0.01
WARMUP_RATIO = 0.06

# generate eval
NUM_BEAMS = 1

# valid subsample (학습 중 속도 개선용)
VALID_SAMPLE_SIZE = 300  # None이면 전체 valid 사용

# Hub
PUSH_TO_HUB = True
HUB_MODEL_ID = "aetin/t5-base-korean-text-summary-mydata"
HUB_PRIVATE_REPO = False

# optional prompt prefix (T5 계열은 종종 도움이 됨)
USE_T5_PREFIX = False
T5_PREFIX = "summarize: "

# 안정성 옵션
USE_FP16 = torch.cuda.is_available()  # grad_norm nan 뜨면 False로 꺼서 원인 분리
MAX_GRAD_NORM = 1.0                   # clip (nan 방지에 도움)

# =========================
# ROUGE-1/2/3 (whitespace n-gram)
# =========================
_space_re = re.compile(r"\s+")

def norm_text(s: str) -> str:
    if s is None:
        return ""
    s = str(s).strip()
    s = _space_re.sub(" ", s).strip()
    return s

def _ngrams(tokens, n: int):
    if n <= 0:
        return []
    return [tuple(tokens[i : i + n]) for i in range(len(tokens) - n + 1)]

def rouge_n_scores(pred: str, ref: str, n: int):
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

def avg_rouge_123(preds: List[str], refs: List[str]):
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
# Data loading
# =========================
def load_csv_to_dataset(csv_path: str) -> Dataset:
    df = pd.read_csv(csv_path)
    if not {"source", "target"}.issubset(set(df.columns)):
        raise ValueError(f"{csv_path} must contain columns: source, target")

    df["source"] = df["source"].apply(norm_text)
    df["target"] = df["target"].apply(norm_text)
    df = df[(df["source"].str.len() > 0) & (df["target"].str.len() > 0)].reset_index(drop=True)

    return Dataset.from_pandas(df[["source", "target"]])

# =========================
# Callback (epoch summary)
# =========================
class EpochSummaryCallback(TrainerCallback):
    def on_epoch_end(self, args, state, control, **kwargs):
        epoch = state.epoch
        logs = state.log_history

        eval_logs = [x for x in logs if x.get("epoch") == epoch and "eval_loss" in x]
        if not eval_logs:
            return
        e = eval_logs[-1]

        print("\n" + "=" * 70)
        print(f"[Epoch {epoch:.0f} Summary]")
        for k in [
            "eval_loss",
            "eval_rouge1_f1", "eval_rouge2_f1", "eval_rouge3_f1",
            "eval_rouge1_precision", "eval_rouge1_recall",
            "eval_rouge2_precision", "eval_rouge2_recall",
            "eval_rouge3_precision", "eval_rouge3_recall",
        ]:
            if k in e:
                print(f"  {k:20s}: {e[k]:.6f}")
        print("=" * 70 + "\n")

# =========================
# Metrics for Seq2SeqTrainer
# =========================
def make_compute_metrics(tokenizer):
    def compute_metrics(eval_pred):
        preds, labels = eval_pred

        # preds가 tuple로 오는 케이스 방어
        if isinstance(preds, tuple):
            preds = preds[0]

        preds = np.asarray(preds)
        labels = np.asarray(labels)

        # ✅ dtype 안정화 (decode에서 음수/overflow 방지)
        preds = preds.astype(np.int64, copy=False)
        labels = labels.astype(np.int64, copy=False)

        # ✅ (중요) preds에 -100 같은 음수 id가 섞일 수 있음 -> pad_token_id로 치환
        preds = np.where(preds < 0, tokenizer.pad_token_id, preds)

        # labels: -100 -> pad_token_id
        labels = np.where(labels == -100, tokenizer.pad_token_id, labels)

        decoded_preds = tokenizer.batch_decode(preds, skip_special_tokens=True)
        decoded_labels = tokenizer.batch_decode(labels, skip_special_tokens=True)

        decoded_preds = [norm_text(x) for x in decoded_preds]
        decoded_labels = [norm_text(x) for x in decoded_labels]

        return avg_rouge_123(decoded_preds, decoded_labels)

    return compute_metrics

# =========================
# Main
# =========================
def main():
    torch.manual_seed(SEED)
    np.random.seed(SEED)

    device = "cuda" if torch.cuda.is_available() else "cpu"
    print("[INFO] device:", device)

    # 1) Load datasets
    train_ds = load_csv_to_dataset(TRAIN_CSV)
    valid_ds = load_csv_to_dataset(VALID_CSV)

    # ✅ validation subsample (고정 seed)
    if VALID_SAMPLE_SIZE is not None and len(valid_ds) > VALID_SAMPLE_SIZE:
        valid_ds = valid_ds.shuffle(seed=SEED).select(range(VALID_SAMPLE_SIZE))
        print(f"[INFO] Validation subsampled to {len(valid_ds)} samples")

    # 2) Tokenizer / Model
    tokenizer = AutoTokenizer.from_pretrained(MODEL_NAME, use_fast=True)
    model = AutoModelForSeq2SeqLM.from_pretrained(MODEL_NAME)

    # 3) Tokenize
    def tokenize_fn(batch: Dict[str, Any]):
        sources = batch["source"]
        if USE_T5_PREFIX:
            sources = [T5_PREFIX + s for s in sources]

        model_inputs = tokenizer(
            sources,
            truncation=True,
            max_length=MAX_SOURCE_LENGTH,
        )

        # target tokenize
        with tokenizer.as_target_tokenizer():
            labels = tokenizer(
                batch["target"],
                truncation=True,
                max_length=MAX_TARGET_LENGTH,
            )

        model_inputs["labels"] = labels["input_ids"]
        return model_inputs

    train_tok = train_ds.map(tokenize_fn, batched=True, remove_columns=["source", "target"])
    valid_tok = valid_ds.map(tokenize_fn, batched=True, remove_columns=["source", "target"])

    # 4) Collator
    data_collator = DataCollatorForSeq2Seq(tokenizer=tokenizer, model=model, return_tensors="pt")

    # 5) Training args
    args = Seq2SeqTrainingArguments(
        output_dir=OUTPUT_DIR,
        seed=SEED,

        learning_rate=LR,
        per_device_train_batch_size=BATCH_SIZE,
        per_device_eval_batch_size=BATCH_SIZE,
        gradient_accumulation_steps=GRAD_ACCUM,
        num_train_epochs=EPOCHS,
        weight_decay=WEIGHT_DECAY,
        warmup_ratio=WARMUP_RATIO,
        max_grad_norm=MAX_GRAD_NORM,

        evaluation_strategy="epoch",
        save_strategy="epoch",
        logging_strategy="epoch",

        predict_with_generate=True,
        generation_num_beams=NUM_BEAMS,
        generation_max_length=MAX_TARGET_LENGTH,

        load_best_model_at_end=True,
        metric_for_best_model="rouge2_f1",
        greater_is_better=True,

        save_total_limit=2,

        fp16=USE_FP16,
        dataloader_num_workers=0,

        push_to_hub=PUSH_TO_HUB,
        hub_model_id=HUB_MODEL_ID if PUSH_TO_HUB else None,
        hub_private_repo=HUB_PRIVATE_REPO if PUSH_TO_HUB else None,

        report_to=[],
    )

    # 6) Trainer
    trainer = Seq2SeqTrainer(
        model=model,
        args=args,
        train_dataset=train_tok,
        eval_dataset=valid_tok,
        tokenizer=tokenizer,
        data_collator=data_collator,
        compute_metrics=make_compute_metrics(tokenizer),
        callbacks=[EpochSummaryCallback()],
    )

    # 7) Train
    trainer.train()

    # 8) Save local
    trainer.save_model(OUTPUT_DIR)
    tokenizer.save_pretrained(OUTPUT_DIR)
    print(f"[OK] Saved locally to: {OUTPUT_DIR}")

    # 9) Push to Hub
    if PUSH_TO_HUB:
        trainer.push_to_hub(commit_message="Finalize fine-tuned KoT5 summarization model")
        print(f"[OK] Pushed to HF Hub: {HUB_MODEL_ID}")

if __name__ == "__main__":
    main()
