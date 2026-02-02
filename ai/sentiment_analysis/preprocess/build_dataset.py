# preprocess/build_dataset.py
import json
from pathlib import Path
import pandas as pd
from tqdm import tqdm
from datasets import Dataset

# -----------------------
# Paths
# -----------------------
TRAIN_BASE_DIR = Path(
    r"C:\Users\SSAFY\Desktop\2학기\data\ai_hub\129.채용면접 인터뷰 데이터"
    r"\01-1.정식개방데이터\Training\02.라벨링데이터"
)
VALID_BASE_DIR = Path(
    r"C:\Users\SSAFY\Desktop\2학기\data\ai_hub\129.채용면접 인터뷰 데이터"
    r"\01-1.정식개방데이터\Validation\02.라벨링데이터"
)

OUT_DIR = Path("data")
OUT_DIR.mkdir(exist_ok=True)

CATEGORY_TO_LABEL = {
    "negative": -1,
    "neutral": 0,
    "positive": 1,
}

# -----------------------
# Core
# -----------------------
def build_sentiment_df_from_dir(base_dir: Path) -> pd.DataFrame:
    rows = []
    json_files = list(base_dir.glob("**/*.json"))

    for p in tqdm(json_files, desc=f"Scanning {base_dir.name}"):
        try:
            with p.open("r", encoding="utf-8") as f:
                obj = json.load(f)
        except Exception:
            continue

        emotions = obj.get("dataSet", {}).get("answer", {}).get("emotion", [])
        if not emotions:
            continue

        for emo in emotions:
            if not isinstance(emo, dict):
                continue

            text = (emo.get("text") or "").strip()
            category = (emo.get("category") or "").strip().lower()

            if not text or category not in CATEGORY_TO_LABEL:
                continue

            rows.append(
                {
                    "RawText": text,
                    "GeneralPolarity": CATEGORY_TO_LABEL[category],
                }
            )

    df = pd.DataFrame(rows)
    if df.empty:
        return df

    df["RawText"] = df["RawText"].astype(str).str.strip()
    df = df[df["RawText"].str.len() > 0]
    df = df.drop_duplicates(subset=["RawText", "GeneralPolarity"]).reset_index(drop=True)
    return df


def save_outputs(df: pd.DataFrame, split: str):
    csv_path = OUT_DIR / f"{split}_sentiment.csv"
    ds_path = OUT_DIR / f"{split}_dataset"

    df = df.rename(columns={"RawText": "text", "GeneralPolarity": "label"})
    df.to_csv(csv_path, index=False, encoding="utf-8-sig")

    # ds = Dataset.from_pandas(df)
    # idx_cols = [c for c in ds.column_names if c.startswith("__index_level_")]
    # if idx_cols:
    #     ds = ds.remove_columns(idx_cols)
    # ds.save_to_disk(ds_path)

    print(f"Saved: {csv_path}")
    print(f"Saved: {ds_path}")


# -----------------------
# Main
# -----------------------
if __name__ == "__main__":
    train_df = build_sentiment_df_from_dir(TRAIN_BASE_DIR)
    valid_df = build_sentiment_df_from_dir(VALID_BASE_DIR)

    print("Train size:", len(train_df))
    print("Valid size:", len(valid_df))
    print("Train labels:\n", train_df["GeneralPolarity"].value_counts().sort_index())
    print("Valid labels:\n", valid_df["GeneralPolarity"].value_counts().sort_index())

    save_outputs(train_df, split="train")
    save_outputs(valid_df, split="valid")
