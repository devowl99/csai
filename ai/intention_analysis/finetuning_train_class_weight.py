import os
import json
import numpy as np
import pandas as pd
from typing import Dict, Any, Optional

import torch
import torch.nn as nn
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
TRAIN_CSV = "data/train_intent.csv"
VALID_CSV = "data/valid_intent.csv"

LABEL2ID_PATH = "data/label2id.json"
ID2LABEL_PATH = "data/id2label.json"
OUTPUT_DIR = "outputs/roberta-intent-class-weighted"
MAX_LENGTH = 256
BATCH_SIZE = 32
GRAD_ACCUM = 1
LR = 2e-5
EPOCHS = 5
SEED = 42
WEIGHT_DECAY = 0.01
WARMUP_RATIO = 0.06

# class weight 옵션
# - "balanced": sklearn 스타일 N/(C*count)와 유사한 역빈도 가중
# - "sqrt": sqrt 역빈도 (과가중 완화)
CLASS_WEIGHT_MODE = "sqrt"   # "balanced" or "sqrt"
MAX_CLASS_WEIGHT = 10.0      # 너무 희소한 라벨이 과도하게 커지는 것 방지(클리핑)

PUSH_TO_HUB = True
HUB_MODEL_ID = "aetin/roberta-interview-intent-class-weight"

# =========================
# Utilities
# =========================
def load_label_maps(label2id_path: str, id2label_path: str):
    with open(label2id_path, "r", encoding="utf-8") as f:
        label2id = json.load(f)
    with open(id2label_path, "r", encoding="utf-8") as f:
        id2label_raw = json.load(f)

    id2label = {int(k): v for k, v in id2label_raw.items()}

    num_labels = len(label2id)
    if num_labels != len(id2label):
        raise ValueError(f"label2id({len(label2id)}) != id2label({len(id2label)})")

    return label2id, id2label, num_labels


def load_csv_to_dataset(csv_path: str) -> Dataset:
    df = pd.read_csv(csv_path)

    if "text" not in df.columns:
        raise ValueError(f"{csv_path} must contain column: text")
    if "label_id" not in df.columns:
        raise ValueError(f"{csv_path} must contain column: label_id")

    before = len(df)
    df = df.dropna(subset=["label_id"]).reset_index(drop=True)
    df["label"] = df["label_id"].astype(int)
    after = len(df)
    if after < before:
        print(f"[WARN] Dropped {before-after} rows due to NaN label_id in {csv_path}")

    return Dataset.from_pandas(df[["text", "label"]])


def compute_class_weights_from_train(train_ds: Dataset, num_labels: int) -> torch.Tensor:
    labels = np.array(train_ds["label"], dtype=np.int64)
    counts = np.bincount(labels, minlength=num_labels).astype(np.float64)

    # 0 카운트 방지(일반적으로 없겠지만 방어)
    counts[counts == 0] = 1.0

    if CLASS_WEIGHT_MODE == "balanced":
        # N / (C * count)
        N = counts.sum()
        weights = N / (num_labels * counts)
    elif CLASS_WEIGHT_MODE == "sqrt":
        # 완화된 역빈도
        N = counts.sum()
        weights = np.sqrt(N / (num_labels * counts))
    else:
        raise ValueError("CLASS_WEIGHT_MODE must be 'balanced' or 'sqrt'")

    # 너무 커지는 weight는 클리핑 (학습 발산 방지)
    weights = np.clip(weights, 1.0, MAX_CLASS_WEIGHT)
    return torch.tensor(weights, dtype=torch.float)


def compute_metrics(eval_pred):
    logits, labels = eval_pred
    preds = np.argmax(logits, axis=-1)
    return {
        "accuracy": accuracy_score(labels, preds),
        "macro_f1": f1_score(labels, preds, average="macro"),
        "weighted_f1": f1_score(labels, preds, average="weighted"),
    }


class EpochSummaryCallback(TrainerCallback):
    def on_epoch_end(self, args, state, control, **kwargs):
        epoch = state.epoch
        logs = state.log_history
        train_logs = [x for x in logs if x.get("epoch") == epoch and "loss" in x and "eval_loss" not in x]
        eval_logs = [x for x in logs if x.get("epoch") == epoch and "eval_loss" in x]
        train_loss = train_logs[-1]["loss"] if train_logs else None
        eval_log = eval_logs[-1] if eval_logs else {}
        print("\n" + "=" * 70)
        print(f"[Epoch {epoch:.0f} Summary]")
        if train_loss is not None:
            print(f"  Train Loss       : {train_loss:.6f}")
        if "eval_loss" in eval_log:
            print(f"  Valid Loss       : {eval_log['eval_loss']:.6f}")
        if "eval_accuracy" in eval_log:
            print(f"  Valid Accuracy   : {eval_log['eval_accuracy']:.6f}")
        if "eval_macro_f1" in eval_log:
            print(f"  Valid Macro F1   : {eval_log['eval_macro_f1']:.6f}")
        if "eval_weighted_f1" in eval_log:
            print(f"  Valid Weighted F1: {eval_log['eval_weighted_f1']:.6f}")
        print("=" * 70 + "\n")


# =========================
# Weighted Trainer
# =========================
class WeightedLossTrainer(Trainer):
    def __init__(self, *args, class_weights: Optional[torch.Tensor] = None, **kwargs):
        super().__init__(*args, **kwargs)
        self.class_weights = class_weights

    def compute_loss(self, model, inputs, return_outputs=False):
        labels = inputs.get("labels")
        outputs = model(**{k: v for k, v in inputs.items() if k != "labels"})
        logits = outputs.logits

        if labels is None:
            # fallback
            loss = outputs.loss
        else:
            if self.class_weights is not None:
                # device 맞추기
                weight = self.class_weights.to(logits.device)
                loss_fct = nn.CrossEntropyLoss(weight=weight)
            else:
                loss_fct = nn.CrossEntropyLoss()
            loss = loss_fct(logits.view(-1, logits.size(-1)), labels.view(-1))

        return (loss, outputs) if return_outputs else loss


def main():
    torch.manual_seed(SEED)
    np.random.seed(SEED)

    label2id, id2label, num_labels = load_label_maps(LABEL2ID_PATH, ID2LABEL_PATH)
    print(f"[INFO] num_labels={num_labels}")

    train_ds = load_csv_to_dataset(TRAIN_CSV)
    valid_ds = load_csv_to_dataset(VALID_CSV)

    # class weights 계산 (train 기준)
    class_weights = compute_class_weights_from_train(train_ds, num_labels)
    print(f"[INFO] class_weights: min={class_weights.min().item():.3f}, max={class_weights.max().item():.3f}")

    tokenizer = AutoTokenizer.from_pretrained(MODEL_NAME, use_fast=True)

    model = AutoModelForSequenceClassification.from_pretrained(
        MODEL_NAME,
        num_labels=num_labels,
        id2label=id2label,
        label2id=label2id,
    )

    def tokenize_fn(batch: Dict[str, Any]):
        return tokenizer(batch["text"], truncation=True, max_length=MAX_LENGTH)

    train_ds = train_ds.map(tokenize_fn, batched=True, remove_columns=["text"])
    valid_ds = valid_ds.map(tokenize_fn, batched=True, remove_columns=["text"])

    data_collator = DataCollatorWithPadding(tokenizer=tokenizer, return_tensors="pt")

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
        report_to=[],
    )

    trainer = WeightedLossTrainer(
        model=model,
        args=args,
        train_dataset=train_ds,
        eval_dataset=valid_ds,
        tokenizer=tokenizer,
        data_collator=data_collator,
        compute_metrics=compute_metrics,
        callbacks=[EpochSummaryCallback()],
        class_weights=class_weights,
    )

    trainer.train()
    trainer.save_model(OUTPUT_DIR)
    tokenizer.save_pretrained(OUTPUT_DIR)
    print(f"[OK] Saved locally to: {OUTPUT_DIR}")

    if PUSH_TO_HUB:
        trainer.push_to_hub(commit_message="Finalize fine-tuned intent model")
        print(f"[OK] Pushed to HF Hub: {HUB_MODEL_ID}")

if __name__ == "__main__":
    main()
