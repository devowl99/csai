import json
from pathlib import Path
from collections import Counter, defaultdict
from tqdm import tqdm
from pprint import pprint
TRAIN_BASE_DIR = Path(
    r"C:\Users\SSAFY\Desktop\2학기\data\ai_hub\129.채용면접 인터뷰 데이터"
    r"\01-1.정식개방데이터\Training\02.라벨링데이터"
)
VALID_BASE_DIR = Path(
    r"C:\Users\SSAFY\Desktop\2학기\data\ai_hub\129.채용면접 인터뷰 데이터"
    r"\01-1.정식개방데이터\Validation\02.라벨링데이터"
)

def analyze_emotion_values(base_dir: Path):
    """
    모든 json 파일을 순회하면서
    - emotion.category 분포
    - emotion.expression 분포
    - emotion 개수 분포
    를 확인한다.
    """
    category_counter = Counter()
    expression_counter = Counter()
    emotion_len_counter = Counter()

    total_files = 0
    files_with_emotion = 0
    # cnt = 0 
    for json_path in tqdm(base_dir.glob("**/*.json")):
        try:
            with json_path.open("r", encoding="utf-8") as f:
                data = json.load(f)
        except Exception:
            continue

        total_files += 1

        emotions = (
            data
            .get("dataSet", {})
            .get("answer", {})
            .get("emotion", [])
        )
        
        emotion_len_counter[len(emotions)] += 1
        # if emotions:
        #     cnt += 1
        #     pprint(data)
        # if cnt == 5:
        #     break
        if not emotions:
            continue

        files_with_emotion += 1

        for emo in emotions:
            if not isinstance(emo, dict):
                continue

            category = emo.get("category")
            expression = emo.get("expression")

            if category:
                category_counter[category] += 1
            if expression:
                expression_counter[expression] += 1

    print("📁 전체 JSON 파일 수:", total_files)
    print("😊 emotion이 존재하는 파일 수:", files_with_emotion)
    print()

    print("=== emotion 개수 분포 (파일 기준) ===")
    for k, v in sorted(emotion_len_counter.items()):
        print(f"{k:>2}개 emotion : {v} files")

    print("\n=== emotion.category 분포 ===")
    for k, v in category_counter.most_common():
        print(f"{k:>15} : {v}")

    print("\n=== emotion.expression 분포 ===")
    for k, v in expression_counter.most_common():
        print(f"{k:>15} : {v}")

    return {
        "total_files": total_files,
        "files_with_emotion": files_with_emotion,
        "emotion_len_counter": emotion_len_counter,
        "category_counter": category_counter,
        "expression_counter": expression_counter,
    }


_ = analyze_emotion_values(TRAIN_BASE_DIR)

_ = analyze_emotion_values(VALID_BASE_DIR)