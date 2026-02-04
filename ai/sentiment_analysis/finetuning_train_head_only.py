import os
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
    set_seed,
)
from sklearn.metrics import accuracy_score, f1_score


# =========================
# Config
# =========================
MODEL_NAME = "beomi/KcELECTRA-base-v2022"
TRAIN_CSV = "data/train_sentiment.csv"
VALID_CSV = "data/valid_sentiment.csv"

OUTPUT_DIR = "outputs/kcELECTRA-sentiment-3class-headonly"
MAX_LENGTH = 256
BATCH_SIZE = 16
GRAD_ACCUM = 1

# head-only면 LR 조금 크게 줘도 안전한 편 (너 설정 유지)
LR = 5e-5
EPOCHS = 5

SEED = 42
WEIGHT_DECAY = 0.01
WARMUP_RATIO = 0.06

# Hugging Face Hub
PUSH_TO_HUB = True
HUB_MODEL_ID = "aetin/kcELECTRA-interview-sentiment-3class-headonly"
HUB_PRIVATE_REPO = False

# 라벨 매핑: 원본(-1,0,1) -> 학습용(0,1,2)
LABEL_MAP = {-1: 0, 0: 1, 1: 2}
ID2LABEL = {0: "NEGATIVE", 1: "NEUTRAL", 2: "POSITIVE"}
LABEL2ID = {"NEGATIVE": 0, "NEUTRAL": 1, "POSITIVE": 2}


# =========================
# Utilities
# =========================
def load_csv_to_dataset(csv_path: str) -> Dataset:
    df = pd.read_csv(csv_path)

    if "text" not in df.columns or "label" not in df.columns:
        raise ValueError(f"{csv_path} must contain columns: text, label")

    df["label"] = df["label"].map(LABEL_MAP)

    before = len(df)
    df = df.dropna(subset=["label"]).reset_index(drop=True)
    df["label"] = df["label"].astype(int)
    after = len(df)
    if after < before:
        print(f"[WARN] Dropped {before-after} rows due to unmapped labels in {csv_path}")

    df = df[["text", "label"]]
    return Dataset.from_pandas(df, preserve_index=False)


def compute_metrics(eval_pred):
    logits, labels = eval_pred
    preds = np.argmax(logits, axis=-1)

    acc = accuracy_score(labels, preds)
    macro = f1_score(labels, preds, average="macro")
    weighted = f1_score(labels, preds, average="weighted")
    return {"accuracy": acc, "macro_f1": macro, "weighted_f1": weighted}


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


def freeze_backbone_train_head_only(model):
    """
    backbone(encoder) 전체 freeze 하고, 분류 head만 학습하도록 설정.
    HF SequenceClassification 모델은 보통 classifier 또는 score 속성을 사용.
    """
    # 1) 전부 freeze
    for p in model.parameters():
        p.requires_grad = False

    # 2) head만 unfreeze
    head_found = False
    for head_attr in ["classifier", "score"]:
        if hasattr(model, head_attr) and getattr(model, head_attr) is not None:
            for p in getattr(model, head_attr).parameters():
                p.requires_grad = True
            head_found = True

    # 3) fallback: 이름 기반으로 head 추정
    if not head_found:
        for n, p in model.named_parameters():
            if any(k in n.lower() for k in ["classifier", "score", "head", "output"]):
                p.requires_grad = True
                head_found = True

    if not head_found:
        raise RuntimeError("분류 head를 찾지 못했어. model.named_parameters()로 구조 확인 필요.")

    # 디버그 출력
    trainable = sum(p.numel() for p in model.parameters() if p.requires_grad)
    total = sum(p.numel() for p in model.parameters())
    print(f"[INFO] Head-only mode ON. Trainable params: {trainable:,} / {total:,} ({trainable/total*100:.4f}%)")

    # 어떤 파라미터가 학습되는지 대략 확인
    # (너무 길면 주석 처리)
    for n, p in model.named_parameters():
        if p.requires_grad:
            print(f"  [TRAIN] {n}")


def main():
    set_seed(SEED)
    torch.backends.cudnn.deterministic = True
    torch.backends.cudnn.benchmark = False

    # 1) Load datasets
    train_ds = load_csv_to_dataset(TRAIN_CSV)
    valid_ds = load_csv_to_dataset(VALID_CSV)

    # 2) Tokenizer / Model
    tokenizer = AutoTokenizer.from_pretrained(MODEL_NAME, use_fast=True)

    model = AutoModelForSequenceClassification.from_pretrained(
        MODEL_NAME,
        num_labels=3,
        id2label=ID2LABEL,
        label2id=LABEL2ID,
        ignore_mismatched_sizes=True,
    )

    model.config.problem_type = "single_label_classification"

    # ✅ 핵심: head-only
    freeze_backbone_train_head_only(model)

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

        # head-only일 때도 안전하게 유지
        remove_unused_columns=False,

        # Hub
        push_to_hub=PUSH_TO_HUB,
        hub_model_id=HUB_MODEL_ID if PUSH_TO_HUB else None,
        hub_private_repo=HUB_PRIVATE_REPO if PUSH_TO_HUB else None,

        report_to=[],
    )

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

    trainer.train()

    trainer.save_model(OUTPUT_DIR)
    tokenizer.save_pretrained(OUTPUT_DIR)
    print(f"[OK] Saved locally to: {OUTPUT_DIR}")

    if PUSH_TO_HUB:
        trainer.push_to_hub(commit_message="Finalize head-only fine-tuned sentiment 3-class model")
        print(f"[OK] Pushed to HF Hub: {HUB_MODEL_ID}")


if __name__ == "__main__":
    main()
