import os
import numpy as np
import pandas as pd
from dataclasses import dataclass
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
MODEL_NAME = "alsgyu/sentiment-analysis-fine-tuned-model"        # 베이스 모델(원하는 걸로 교체 가능)
TRAIN_CSV = "data/train_sentiment.csv"
VALID_CSV = "data/valid_sentiment.csv"

OUTPUT_DIR = "outputs/kcbert-sentiment"
MAX_LENGTH = 256
BATCH_SIZE = 16
GRAD_ACCUM = 1
LR = 2e-5
EPOCHS = 3
SEED = 42
WEIGHT_DECAY = 0.01
WARMUP_RATIO = 0.06

# Hugging Face Hub
PUSH_TO_HUB = True
HUB_MODEL_ID = "aetin/kcbert-interview-sentiment-ex1"  # 너 계정/레포명으로 변경
HUB_PRIVATE_REPO = False


# 라벨 매핑: 원본(-1,0,1) -> 학습용(0,1,2)
LABEL_MAP = {-1: 0, 0: 1, 1: 2}
ID2LABEL = {0: "NEGATIVE", 1: "NEUTRAL", 2: "POSITIVE"}
LABEL2ID = {v: k for k, v in ID2LABEL.items()}


# =========================
# Utilities
# =========================
def load_csv_to_dataset(csv_path: str) -> Dataset:
    df = pd.read_csv(csv_path)

    # 필수 컬럼 체크
    if "text" not in df.columns or "label" not in df.columns:
        raise ValueError(f"{csv_path} must contain columns: text, label")

    # label -> 0/1/2
    df["label"] = df["label"].map(LABEL_MAP)

    # 매핑 실패(NaN) 방어
    before = len(df)
    df = df.dropna(subset=["label"]).reset_index(drop=True)
    df["label"] = df["label"].astype(int)
    after = len(df)
    if after < before:
        print(f"[WARN] Dropped {before-after} rows due to unmapped labels in {csv_path}")

    return Dataset.from_pandas(df)


def compute_metrics(eval_pred):
    logits, labels = eval_pred
    preds = np.argmax(logits, axis=-1)

    acc = accuracy_score(labels, preds)
    macro = f1_score(labels, preds, average="macro")
    weighted = f1_score(labels, preds, average="weighted")
    return {
        "accuracy": acc,
        "macro_f1": macro,
        "weighted_f1": weighted,
    }


class EpochSummaryCallback(TrainerCallback):
    """
    epoch마다 training loss / eval loss / metrics를 보기 좋게 출력.
    Trainer가 기록하는 log_history를 활용한다.
    """
    def on_epoch_end(self, args, state, control, **kwargs):
        # 최근 로그 중에서 epoch에 해당하는 항목을 찾아 요약 출력
        # log_history에는 training loss(logs["loss"])와 eval 로그(eval_loss, eval_accuracy 등)가 섞여 들어감
        epoch = state.epoch
        logs = state.log_history

        # 이번 epoch의 마지막 training log (loss가 있는 것)
        train_logs = [x for x in logs if x.get("epoch") == epoch and "loss" in x and "eval_loss" not in x]
        eval_logs = [x for x in logs if x.get("epoch") == epoch and "eval_loss" in x]

        train_loss = train_logs[-1]["loss"] if train_logs else None
        eval_log = eval_logs[-1] if eval_logs else {}

        # eval metrics
        eval_loss = eval_log.get("eval_loss")
        eval_acc = eval_log.get("eval_accuracy")
        eval_macro = eval_log.get("eval_macro_f1")
        eval_weighted = eval_log.get("eval_weighted_f1")

        print("\n" + "=" * 70)
        print(f"[Epoch {epoch:.0f} Summary]")
        if train_loss is not None:
            print(f"  Train Loss      : {train_loss:.6f}")
        if eval_loss is not None:
            print(f"  Valid Loss      : {eval_loss:.6f}")
        if eval_acc is not None:
            print(f"  Valid Accuracy  : {eval_acc:.6f}")
        if eval_macro is not None:
            print(f"  Valid Macro F1  : {eval_macro:.6f}")
        if eval_weighted is not None:
            print(f"  Valid Weighted F1: {eval_weighted:.6f}")
        print("=" * 70 + "\n")


def main():
    # 재현성
    torch.manual_seed(SEED)
    np.random.seed(SEED)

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

    # 4) Collator (dynamic padding)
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

        # epoch마다 평가/저장/로깅
        evaluation_strategy="epoch",
        save_strategy="epoch",
        logging_strategy="epoch",

        # best model 선택
        load_best_model_at_end=True,
        metric_for_best_model="macro_f1",
        greater_is_better=True,

        # 로컬 저장 관리
        save_total_limit=2,

        # 성능/속도
        fp16=torch.cuda.is_available(),  # GPU면 fp16 사용
        dataloader_num_workers=0,

        # Hub
        push_to_hub=PUSH_TO_HUB,
        hub_model_id=HUB_MODEL_ID if PUSH_TO_HUB else None,
        hub_private_repo=HUB_PRIVATE_REPO if PUSH_TO_HUB else None,

        # 로그를 wandb 등으로 보내지 않음(원하면 바꿔)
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

    # 8) Final save (local)
    trainer.save_model(OUTPUT_DIR)
    tokenizer.save_pretrained(OUTPUT_DIR)
    print(f"[OK] Saved locally to: {OUTPUT_DIR}")

    # 9) Push to Hub
    if PUSH_TO_HUB:
        # train 과정에서 epoch별로 push도 가능하지만, 마지막에 한 번 더 확정 push 권장
        trainer.push_to_hub(commit_message="Finalize fine-tuned sentiment model")
        print(f"[OK] Pushed to HF Hub: {HUB_MODEL_ID}")


if __name__ == "__main__":
    main()
