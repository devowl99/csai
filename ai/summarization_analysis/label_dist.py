import json
from pathlib import Path
from collections import Counter
from tqdm import tqdm

TRAIN_BASE_DIR = Path(
    r"C:\Users\SSAFY\Desktop\2학기\data\ai_hub\129.채용면접 인터뷰 데이터"
    r"\01-1.정식개방데이터\Training\02.라벨링데이터"
)
VALID_BASE_DIR = Path(
    r"C:\Users\SSAFY\Desktop\2학기\data\ai_hub\129.채용면접 인터뷰 데이터"
    r"\01-1.정식개방데이터\Validation\02.라벨링데이터"
)

def analyze_intent_values(base_dir: Path, target: str = "answer"):
    """
    모든 json 파일을 순회하면서
    - intent.category 분포
    - intent.expression 분포
    - intent 개수 분포
    를 확인한다.

    target: "answer" | "question"
      - answer: dataSet.answer.intent
      - question: dataSet.question.intent
    """
    if target not in ("answer", "question"):
        raise ValueError("target must be 'answer' or 'question'")

    category_counter = Counter()
    expression_counter = Counter()
    intent_len_counter = Counter()

    total_files = 0
    files_with_intent = 0

    for json_path in tqdm(base_dir.glob("**/*.json")):
        try:
            with json_path.open("r", encoding="utf-8") as f:
                data = json.load(f)
        except Exception:
            continue

        total_files += 1

        intents = (
            data
            .get("dataSet", {})
            .get(target, {})
            .get("intent", [])
        )

        # intent 필드가 None/딕셔너리로 오는 케이스 방어
        if intents is None:
            intents = []
        elif isinstance(intents, dict):
            intents = [intents]
        elif not isinstance(intents, list):
            intents = []

        intent_len_counter[len(intents)] += 1

        if not intents:
            continue

        files_with_intent += 1

        for it in intents:
            if not isinstance(it, dict):
                continue

            category = it.get("category")
            expression = it.get("expression")

            if category:
                category_counter[category] += 1
            if expression:
                expression_counter[expression] += 1

    print(f"📁 전체 JSON 파일 수 ({target}):", total_files)
    print(f"🏷️ intent가 존재하는 파일 수 ({target}):", files_with_intent)
    print()

    print("=== intent 개수 분포 (파일 기준) ===")
    for k, v in sorted(intent_len_counter.items()):
        print(f"{k:>2}개 intent : {v} files")

    print("\n=== intent.category 분포 ===")
    for k, v in category_counter.most_common():
        print(f"{k:>15} : {v}")

    print("\n=== intent.expression 분포 ===")
    for k, v in expression_counter.most_common():
        print(f"{k:>15} : {v}")

    return {
        "total_files": total_files,
        "files_with_intent": files_with_intent,
        "intent_len_counter": intent_len_counter,
        "category_counter": category_counter,
        "expression_counter": expression_counter,
    }

# answer intent 분포
_ = analyze_intent_values(TRAIN_BASE_DIR, target="answer")
_ = analyze_intent_values(VALID_BASE_DIR, target="answer")

