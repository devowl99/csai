# preprocess/build_dataset.py
import json
from pathlib import Path
from collections import Counter
import pandas as pd
from tqdm import tqdm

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

# -----------------------
# Config
# -----------------------
# 라벨 구성 방식:
# - "category_expression": f"{category}::{expression}" (추천)
# - "category"
# - "expression"
LABEL_MODE = "category_expression"

# intent.text가 비어있는 케이스가 있으니 answer.raw.text로 fallback
USE_RAW_ANSWER_FALLBACK = True

# ---- 롱테일 컷 옵션 ----
# count < MIN_LABEL_COUNT 인 라벨을 희소 라벨로 간주
MIN_LABEL_COUNT = 20

# 희소 라벨 처리 정책:
# - "merge": 희소 라벨을 OTHER_LABEL로 합치기
# - "drop" : 희소 라벨 샘플을 제거하기
RARE_LABEL_POLICY = "merge"  # "merge" or "drop"

def get_other_label() -> str:
    # LABEL_MODE에 맞춰 OTHER 라벨 문자열 결정
    if LABEL_MODE == "category_expression":
        return "etc::etc"
    return "etc"

OTHER_LABEL = get_other_label()

# -----------------------
# Helpers
# -----------------------
def _make_label(category: str, expression: str) -> str:
    category = (category or "").strip()
    expression = (expression or "").strip()

    if LABEL_MODE == "category_expression":
        if not category or not expression:
            return ""
        return f"{category}::{expression}"

    if LABEL_MODE == "category":
        return category or ""

    if LABEL_MODE == "expression":
        return expression or ""

    raise ValueError("LABEL_MODE must be one of: category_expression | category | expression")


def _safe_list(x):
    if x is None:
        return []
    if isinstance(x, dict):
        return [x]
    if isinstance(x, list):
        return x
    return []

# -----------------------
# Core extraction
# -----------------------
def build_intent_df_from_dir(base_dir: Path) -> pd.DataFrame:
    rows = []
    json_files = list(base_dir.glob("**/*.json"))

    for p in tqdm(json_files, desc=f"Scanning {base_dir.name}"):
        try:
            with p.open("r", encoding="utf-8") as f:
                obj = json.load(f)
        except Exception:
            continue

        answer_obj = obj.get("dataSet", {}).get("answer", {})
        intents = _safe_list(answer_obj.get("intent", []))
        if not intents:
            continue

        raw_answer_text = ((answer_obj.get("raw", {}) or {}).get("text", "") or "").strip()

        for it in intents:
            if not isinstance(it, dict):
                continue

            text = (it.get("text") or "").strip()
            if (not text) and USE_RAW_ANSWER_FALLBACK:
                text = raw_answer_text

            category = (it.get("category") or "").strip()
            expression = (it.get("expression") or "").strip()
            label = _make_label(category, expression)

            if not text or not label:
                continue

            rows.append(
                {
                    "text": text,
                    "label": label,
                    "category": category,
                    "expression": expression,
                    "source_file": str(p),
                }
            )

    df = pd.DataFrame(rows)
    if df.empty:
        return df

    df["text"] = df["text"].astype(str).str.strip()
    df = df[df["text"].str.len() > 0]
    df = df.drop_duplicates(subset=["text", "label"]).reset_index(drop=True)
    return df

# -----------------------
# Long-tail processing
# -----------------------
def apply_longtail_policy(train_df: pd.DataFrame, valid_df: pd.DataFrame):
    """
    - train label count 기반으로 희소 라벨 판단
    - policy가 merge면 OTHER_LABEL로 합침
    - policy가 drop이면 해당 샘플 제거
    - valid에도 동일 규칙 적용(중요: train 기준)
    """
    if train_df.empty:
        return train_df, valid_df, set(), Counter()

    label_counts = Counter(train_df["label"].tolist())
    rare_labels = {lab for lab, c in label_counts.items() if c < MIN_LABEL_COUNT}

    def _transform(df: pd.DataFrame) -> pd.DataFrame:
        if df.empty:
            return df

        if RARE_LABEL_POLICY == "merge":
            df = df.copy()
            df.loc[df["label"].isin(rare_labels), "label"] = OTHER_LABEL
            return df

        if RARE_LABEL_POLICY == "drop":
            return df[~df["label"].isin(rare_labels)].reset_index(drop=True)

        raise ValueError("RARE_LABEL_POLICY must be 'merge' or 'drop'")

    train_df2 = _transform(train_df).reset_index(drop=True)
    valid_df2 = _transform(valid_df).reset_index(drop=True)

    # merge 정책이면 OTHER_LABEL이 train에 생겼을 수 있으니 count 재계산(참고용)
    new_counts = Counter(train_df2["label"].tolist()) if not train_df2.empty else Counter()
    return train_df2, valid_df2, rare_labels, new_counts

# -----------------------
# Label mapping
# -----------------------
def make_label_maps_from_train(train_df: pd.DataFrame):
    """
    train_df의 라벨을 기반으로 label2id / id2label 생성.
    정렬은 재현성을 위해 알파벳(문자열) 정렬.
    """
    labels = sorted(train_df["label"].unique().tolist())
    label2id = {lab: i for i, lab in enumerate(labels)}
    id2label = {str(i): lab for lab, i in label2id.items()}  # json 키는 문자열이 안전
    return label2id, id2label

def apply_label_ids(df: pd.DataFrame, label2id: dict, unknown_policy: str = "drop") -> pd.DataFrame:
    """
    valid에 train에 없던 라벨이 있을 수 있음.
    - merge 정책이면 사실상 대부분 OTHER로 가므로 적을 가능성이 큼.
    그래도 방어적으로 처리.
    unknown_policy:
      - "drop": 매핑 없는 라벨 샘플 제거
      - "merge": OTHER_LABEL로 바꾼 뒤 매핑
    """
    if df.empty:
        return df

    df = df.copy()
    unknown_mask = ~df["label"].isin(label2id.keys())
    if unknown_mask.any():
        if unknown_policy == "merge":
            df.loc[unknown_mask, "label"] = OTHER_LABEL
            # OTHER_LABEL이 label2id에 없으면(드문 케이스) 추가해버리면 train/valid id 불일치 위험
            # => 여기서는 drop 처리
            df = df[df["label"].isin(label2id.keys())]
        elif unknown_policy == "drop":
            df = df[~unknown_mask]
        else:
            raise ValueError("unknown_policy must be 'drop' or 'merge'")

    df["label_id"] = df["label"].map(label2id).astype(int)
    return df.reset_index(drop=True)

# -----------------------
# Save
# -----------------------
def save_outputs(train_df: pd.DataFrame, valid_df: pd.DataFrame, label2id: dict, id2label: dict):
    train_csv = OUT_DIR / "train_intent.csv"
    valid_csv = OUT_DIR / "valid_intent.csv"
    l2i_path = OUT_DIR / "label2id.json"
    i2l_path = OUT_DIR / "id2label.json"

    train_df.to_csv(train_csv, index=False, encoding="utf-8-sig")
    valid_df.to_csv(valid_csv, index=False, encoding="utf-8-sig")

    with l2i_path.open("w", encoding="utf-8") as f:
        json.dump(label2id, f, ensure_ascii=False, indent=2)
    with i2l_path.open("w", encoding="utf-8") as f:
        json.dump(id2label, f, ensure_ascii=False, indent=2)

    print(f"Saved: {train_csv}")
    print(f"Saved: {valid_csv}")
    print(f"Saved: {l2i_path}")
    print(f"Saved: {i2l_path}")

# -----------------------
# Main
# -----------------------
if __name__ == "__main__":
    # 1) extract
    train_df = build_intent_df_from_dir(TRAIN_BASE_DIR)
    valid_df = build_intent_df_from_dir(VALID_BASE_DIR)

    print("Raw Train size:", len(train_df))
    print("Raw Valid size:", len(valid_df))

    # 2) long-tail cut (train 기준으로 rare 결정)
    train_df, valid_df, rare_labels, new_counts = apply_longtail_policy(train_df, valid_df)

    print("\n=== Long-tail policy ===")
    print("LABEL_MODE:", LABEL_MODE)
    print("MIN_LABEL_COUNT:", MIN_LABEL_COUNT)
    print("RARE_LABEL_POLICY:", RARE_LABEL_POLICY)
    print("OTHER_LABEL:", OTHER_LABEL)
    print("Rare label types:", len(rare_labels))

    print("\nProcessed Train size:", len(train_df))
    print("Processed Valid size:", len(valid_df))

    if not train_df.empty:
        print("\nTrain label top20:\n", train_df["label"].value_counts().head(20))
        print("\nTrain #labels:", train_df["label"].nunique())

    # 3) make label maps from train
    if train_df.empty:
        raise RuntimeError("Train dataframe is empty after preprocessing. Check filtering/paths/options.")

    label2id, id2label = make_label_maps_from_train(train_df)

    # 4) apply label_id to both splits (train 기준)
    train_df = apply_label_ids(train_df, label2id, unknown_policy="drop")
    valid_df = apply_label_ids(valid_df, label2id, unknown_policy="merge")  # valid에서 미지 라벨은 etc로

    # 5) save
    save_outputs(train_df, valid_df, label2id, id2label)
