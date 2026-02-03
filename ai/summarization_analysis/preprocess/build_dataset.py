# preprocess/build_summarization_dataset.py
import json
import re
from pathlib import Path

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
# 최소 길이(문자 기준). 너무 짧으면 학습에 노이즈가 되기 쉬움.
MIN_SOURCE_CHARS = 20
MIN_TARGET_CHARS = 10

# 너무 긴 샘플 제거(문자 기준; 토크나이즈 전 간단 컷)
MAX_SOURCE_CHARS = 4000
MAX_TARGET_CHARS = 1500

# 선택: question을 prefix로 붙일지 (면접 답변 요약은 질문 컨텍스트가 도움 될 때가 많음)
USE_QUESTION_PREFIX = False
QUESTION_PREFIX_FMT = "질문: {q}\n답변: {a}"

# 텍스트 정규화 옵션
NORMALIZE_SPACES = True

# -----------------------
# Helpers
# -----------------------
_space_re = re.compile(r"\s+")

def _norm_text(s: str) -> str:
    if s is None:
        return ""
    s = str(s).strip()
    if NORMALIZE_SPACES:
        s = _space_re.sub(" ", s).strip()
    return s

def _safe_get(obj: dict, keys: list, default=None):
    cur = obj
    for k in keys:
        if not isinstance(cur, dict):
            return default
        cur = cur.get(k)
        if cur is None:
            return default
    return cur

# -----------------------
# Core extraction
# -----------------------
def build_summarization_df_from_dir(base_dir: Path) -> pd.DataFrame:
    rows = []
    json_files = list(base_dir.glob("**/*.json"))

    for p in tqdm(json_files, desc=f"Scanning {base_dir.name}"):
        try:
            with p.open("r", encoding="utf-8") as f:
                obj = json.load(f)
        except Exception:
            continue

        # source = answer.raw.text
        answer_raw = _safe_get(obj, ["dataSet", "answer", "raw", "text"], default="")
        answer_raw = _norm_text(answer_raw)

        # target = answer.summary.text
        summary_text = _safe_get(obj, ["dataSet", "answer", "summary", "text"], default="")
        summary_text = _norm_text(summary_text)

        if not answer_raw or not summary_text:
            continue

        # optional: question prefix
        if USE_QUESTION_PREFIX:
            q = _safe_get(obj, ["dataSet", "question", "raw", "text"], default="")
            q = _norm_text(q)
            if q:
                answer_raw = QUESTION_PREFIX_FMT.format(q=q, a=answer_raw)

        # basic length filters
        if len(answer_raw) < MIN_SOURCE_CHARS or len(summary_text) < MIN_TARGET_CHARS:
            continue
        if len(answer_raw) > MAX_SOURCE_CHARS or len(summary_text) > MAX_TARGET_CHARS:
            continue

        # metadata (optional)
        info = _safe_get(obj, ["dataSet", "info"], default={}) or {}
        rows.append(
            {
                "source": answer_raw,
                "target": summary_text,
                # "occupation": (info.get("occupation") or "").strip(),
                # "channel": (info.get("channel") or "").strip(),
                # "place": (info.get("place") or "").strip(),
                # "gender": (info.get("gender") or "").strip(),
                # "ageRange": (info.get("ageRange") or "").strip(),
                # "experience": (info.get("experience") or "").strip(),
                # "source_file": str(p),
            }
        )

    df = pd.DataFrame(rows)
    if df.empty:
        return df

    # 중복 제거: (source,target) 기준
    df["source"] = df["source"].astype(str).str.strip()
    df["target"] = df["target"].astype(str).str.strip()
    df = df[(df["source"].str.len() > 0) & (df["target"].str.len() > 0)]
    df = df.drop_duplicates(subset=["source", "target"]).reset_index(drop=True)
    return df

# -----------------------
# Save
# -----------------------
def save_outputs(train_df: pd.DataFrame, valid_df: pd.DataFrame):
    train_csv = OUT_DIR / "train_summarization.csv"
    valid_csv = OUT_DIR / "valid_summarization.csv"

    train_df.to_csv(train_csv, index=False, encoding="utf-8-sig")
    valid_df.to_csv(valid_csv, index=False, encoding="utf-8-sig")

    print(f"Saved: {train_csv}")
    print(f"Saved: {valid_csv}")

    # quick stats
    def _stats(df: pd.DataFrame, name: str):
        if df.empty:
            print(f"[{name}] empty")
            return
        src_len = df["source"].str.len()
        tgt_len = df["target"].str.len()
        print(f"\n[{name}] size={len(df)}")
        print(f"  source chars: mean={src_len.mean():.1f}, p50={src_len.median():.0f}, p95={src_len.quantile(0.95):.0f}, max={src_len.max()}")
        print(f"  target chars: mean={tgt_len.mean():.1f}, p50={tgt_len.median():.0f}, p95={tgt_len.quantile(0.95):.0f}, max={tgt_len.max()}")

    _stats(train_df, "train")
    _stats(valid_df, "valid")

# -----------------------
# Main
# -----------------------
if __name__ == "__main__":
    train_df = build_summarization_df_from_dir(TRAIN_BASE_DIR)
    valid_df = build_summarization_df_from_dir(VALID_BASE_DIR)

    print("Processed Train size:", len(train_df))
    print("Processed Valid size:", len(valid_df))

    if train_df.empty:
        raise RuntimeError("Train dataframe is empty after preprocessing. Check paths/options/filters.")

    save_outputs(train_df, valid_df)
