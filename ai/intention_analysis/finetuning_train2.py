import os
import json
import numpy as np
import pandas as pd
from typing import Dict, Any

import torch
from datasets import Dataset
from transformers import (
    AutoTokenizer,
    AutoModelForSequenceClassification,
    DataCollatorWithPadding,
    TrainingArguments,
    Trainer,
    TrainerCallback,
)
from sklearn.metrics import accuracy_score, f1_score


# =========================
# Config
# =========================
MODEL_NAME = "klue/roberta-base"
# MODEL_NAME = "snunlp/KR-ELECTRA-discriminator"
TRAIN_CSV = "data/train_intent.csv"
VALID_CSV = "data/valid_intent.csv"

LABEL2ID_PATH = "data/label2id.json"
ID2LABEL_PATH = "data/id2label.json"

OUTPUT_DIR = "outputs/roberta-intent"
MAX_LENGTH = 256
BATCH_SIZE = 32
GRAD_ACCUM = 1
LR = 2e-5
EPOCHS = 10
SEED = 42
WEIGHT_DECAY = 0.01
WARMUP_RATIO = 0.06

# Hub (원하면 켜)
PUSH_TO_HUB = True
HUB_MODEL_ID = "aetin/roberta-interview-intent"
HUB_PRIVATE_REPO = False


# =========================
# Utilities
# =========================
def load_label_maps(label2id_path: str, id2label_path: str):
    with open(label2id_path, "r", encoding="utf-8") as f:
        label2id = json.load(f)
    with open(id2label_path, "r", encoding="utf-8") as f:
        id2label_raw = json.load(f)

    # id2label은 json 특성상 key가 문자열일 수 있음 -> model config는 int key가 더 안전
    id2label = {int(k): v for k, v in id2label_raw.items()}

    # sanity
    num_labels = len(label2id)
    if num_labels != len(id2label):
        raise ValueError(f"label2id({len(label2id)}) != id2label({len(id2label)})")

    return label2id, id2label, num_labels


def load_csv_to_dataset(csv_path: str, require_label_id: bool = True) -> Dataset:
    df = pd.read_csv(csv_path)

    # 필수 컬럼 체크
    if "text" not in df.columns:
        raise ValueError(f"{csv_path} must contain column: text")

    if require_label_id and "label_id" not in df.columns:
        raise ValueError(
            f"{csv_path} must contain column: label_id (int). "
            "Make sure you generated train_intent.csv/valid_intent.csv with label_id."
        )

    # label_id 정리
    if require_label_id:
        before = len(df)
        df = df.dropna(subset=["label_id"]).reset_index(drop=True)
        df["label"] = df["label_id"].astype(int)   # HF Trainer는 기본적으로 'label' 컬럼을 기대
        after = len(df)
        if after < before:
            print(f"[WARN] Dropped {before-after} rows due to NaN label_id in {csv_path}")
    else:
        # (옵션) label(string) 기반으로 돌리고 싶을 때는 여기서 label2id로 매핑하면 됨
        raise NotImplementedError("Set require_label_id=True or implement label mapping here.")

    # 학습에 필요없는 컬럼 제거 (원하면 남겨도 됨)
    keep_cols = ["text", "label"]
    df = df[keep_cols]

    return Dataset.from_pandas(df)


def compute_metrics(eval_pred):
    logits, labels = eval_pred
    preds = np.argmax(logits, axis=-1)

    acc = accuracy_score(labels, preds)
    macro = f1_score(labels, preds, average="macro")
    weighted = f1_score(labels, preds, average="weighted")
    return {
        "accuracy": acc,
        "macro_f1": macro,         # 클래스 불균형에 더 민감 (50클래스면 중요)
        "weighted_f1": weighted,   # 전체 성능 체감용
    }


class EpochSummaryCallback(TrainerCallback):
    def on_epoch_end(self, args, state, control, **kwargs):
        epoch = state.epoch
        logs = state.log_history

        train_logs = [x for x in logs if x.get("epoch") == epoch and "loss" in x and "eval_loss" not in x]
        eval_logs = [x for x in logs if x.get("epoch") == epoch and "eval_loss" in x]

        train_loss = train_logs[-1]["loss"] if train_logs else None
        eval_log = eval_logs[-1] if eval_logs else {}

        eval_loss = eval_log.get("eval_loss")
        eval_acc = eval_log.get("eval_accuracy")
        eval_macro = eval_log.get("eval_macro_f1")
        eval_weighted = eval_log.get("eval_weighted_f1")

        print("\n" + "=" * 70)
        print(f"[Epoch {epoch:.0f} Summary]")
        if train_loss is not None:
            print(f"  Train Loss       : {train_loss:.6f}")
        if eval_loss is not None:
            print(f"  Valid Loss       : {eval_loss:.6f}")
        if eval_acc is not None:
            print(f"  Valid Accuracy   : {eval_acc:.6f}")
        if eval_macro is not None:
            print(f"  Valid Macro F1   : {eval_macro:.6f}")
        if eval_weighted is not None:
            print(f"  Valid Weighted F1: {eval_weighted:.6f}")
        print("=" * 70 + "\n")


def main():
    # 재현성
    torch.manual_seed(SEED)
    np.random.seed(SEED)

    # 0) Load label maps
    label2id, id2label, num_labels = load_label_maps(LABEL2ID_PATH, ID2LABEL_PATH)
    print(f"[INFO] num_labels = {num_labels}")

    # 1) Load datasets
    train_ds = load_csv_to_dataset(TRAIN_CSV, require_label_id=True)
    valid_ds = load_csv_to_dataset(VALID_CSV, require_label_id=True)

    # 2) Tokenizer / Model
    tokenizer = AutoTokenizer.from_pretrained(MODEL_NAME, use_fast=True)

    model = AutoModelForSequenceClassification.from_pretrained(
        MODEL_NAME,
        num_labels=num_labels,
        id2label=id2label,
        label2id=label2id,
    )

    # 3) Tokenize
    def tokenize_fn(batch: Dict[str, Any]):
        return tokenizer(
            batch["text"],
            truncation=True,
            max_length=MAX_LENGTH,
        )

    train_ds = train_ds.map(tokenize_fn, batched=True, remove_columns=["text"])
    valid_ds = valid_ds.map(tokenize_fn, batched=True, remove_columns=["text"])

    # 4) Collator
    data_collator = DataCollatorWithPadding(tokenizer=tokenizer, return_tensors="pt")

    # 5) Training args
    args = TrainingArguments(
        output_dir=OUTPUT_DIR,
        seed=SEED,

        learning_rate=LR,
        per_device_train_batch_size=BATCH_SIZE,
        per_device_eval_batch_size=BATCH_SIZE,
        gradient_accumulation_steps=GRAD_ACCUM,
        num_train_epochs=EPOCHS,
        weight_decay=WEIGHT_DECAY,
        warmup_ratio=WARMUP_RATIO,

        evaluation_strategy="epoch",
        save_strategy="epoch",
        logging_strategy="epoch",

        load_best_model_at_end=True,
        metric_for_best_model="macro_f1",
        greater_is_better=True,

        save_total_limit=2,

        fp16=torch.cuda.is_available(),
        dataloader_num_workers=0,

        push_to_hub=PUSH_TO_HUB,
        hub_model_id=HUB_MODEL_ID if PUSH_TO_HUB else None,
        hub_private_repo=HUB_PRIVATE_REPO if PUSH_TO_HUB else None,

        report_to=[],
    )

    # 6) Trainer
    trainer = Trainer(
        model=model,
        args=args,
        train_dataset=train_ds,
        eval_dataset=valid_ds,
        tokenizer=tokenizer,
        data_collator=data_collator,
        compute_metrics=compute_metrics,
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
        trainer.push_to_hub(commit_message="Finalize fine-tuned KR-ELECTRA intent model")
        print(f"[OK] Pushed to HF Hub: {HUB_MODEL_ID}")


if __name__ == "__main__":
    main()
