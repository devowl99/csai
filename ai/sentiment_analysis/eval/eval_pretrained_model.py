import pandas as pd
import torch
from torch.utils.data import DataLoader

from datasets import Dataset
from transformers import (
    AutoTokenizer,
    AutoModelForSequenceClassification,
    DataCollatorWithPadding,
)
from sklearn.metrics import accuracy_score, f1_score
from tqdm import tqdm

VALID_CSV = "data/valid_sentiment.csv"
# MODEL_NAME = "nlp04/korean_sentiment_analysis_kcelectra"
# MODEL_NAME = "alsgyu/sentiment-analysis-fine-tuned-model"
MODEL_NAME = "aetin/kcbert-interview-sentiment-ex1"
# MODEL_NAME = "beomi/KcBERT-base"

LABEL_MAP = {-1: 0, 0: 1, 1: 2}

BATCH_SIZE = 32
MAX_LENGTH = 256


@torch.no_grad()
def main():
    device = "cuda" if torch.cuda.is_available() else "cpu"

    # 1) Load CSV
    df = pd.read_csv(VALID_CSV)

    # label -> 0/1/2로 변환 후 labels로 rename (HF 관례)
    df["labels"] = df["label"].map(LABEL_MAP)
    df = df.drop(columns=["label"])

    # 혹시 매핑 실패(NaN) 방어
    df = df.dropna(subset=["labels"]).reset_index(drop=True)
    df["labels"] = df["labels"].astype(int)

    ds = Dataset.from_pandas(df)

    # 2) Load model/tokenizer
    tokenizer = AutoTokenizer.from_pretrained(MODEL_NAME)
    model = AutoModelForSequenceClassification.from_pretrained(MODEL_NAME).to(device)
    model.eval()
    print("num_labels:", model.config.num_labels)
    print("id2label:", model.config.id2label)
    print("label2id:", model.config.label2id)

    # 3) Tokenize (labels는 남겨둬야 함)
    def tokenize_fn(batch):
        return tokenizer(
            batch["text"],
            truncation=True,
            max_length=MAX_LENGTH,
        )

    # text만 제거 (labels는 유지)
    ds = ds.map(tokenize_fn, batched=True, remove_columns=["text"])

    # ✅ 디버깅: 컬럼 확인
    print("Dataset columns:", ds.column_names)
    # 최소한 input_ids/attention_mask/labels가 있어야 함

    # 4) DataLoader + collator (Tensor 보장)
    data_collator = DataCollatorWithPadding(tokenizer=tokenizer, return_tensors="pt")
    dl = DataLoader(ds, batch_size=BATCH_SIZE, shuffle=False, collate_fn=data_collator)

    y_true, y_pred = [], []

    for batch in tqdm(dl, desc="Evaluating"):
        # ✅ labels 키로 받기
        labels = batch["labels"]  # torch.Tensor

        # 모델 입력만 device로
        batch = {k: v.to(device) for k, v in batch.items() if k != "labels"}

        logits = model(**batch).logits
        preds = torch.argmax(logits, dim=-1).cpu()

        y_true.extend(labels.tolist())
        y_pred.extend(preds.tolist())

    print("Accuracy:", accuracy_score(y_true, y_pred))
    print("Macro F1:", f1_score(y_true, y_pred, average="macro"))
    print("Weighted F1:", f1_score(y_true, y_pred, average="weighted"))


if __name__ == "__main__":
    main()
