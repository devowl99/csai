import os
from pathlib import Path
import json
import re
from dotenv import load_dotenv
from openai import OpenAI
from functools import lru_cache

# .env 파일을 읽어 환경 변수로 설정
ROOT_DIR = Path(__file__).resolve().parents[1]

load_dotenv(ROOT_DIR / ".env")  # 프로젝트 폴더의 .env.example에 환경변수 입력
# GMS KEY를 입력하는 단계입니다. 실제 서비스에서는 환경변수나 KMS를 활용하세요!
GMS_BASE_URL = os.getenv("GMS_BASE_URL", "https://gms.ssafy.io/gmsapi/api.openai.com/v1")
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY")
OPENAI_MODEL = os.getenv("OPENAI_MODEL", "gpt-5-mini")
if not OPENAI_API_KEY:
    raise RuntimeError("OPENAI_API_KEY is not set. Please set it in environment or .env")

def _safe_json_text(s: str) -> str:
    s = (s or "").strip()
    s = re.sub(r"^```json\s*", "", s)
    s = re.sub(r"^```\s*", "", s)
    s = re.sub(r"\s*```$", "", s)
    return s

@lru_cache(maxsize=1)
def get_ai_client() -> OpenAI:
    """
    AI Client Singleton instance 생성

    parameter () : None
    return OpenAI : OpenAI 객체
    """
    print("Singleton AI Client를 생성합니다....")
    return OpenAI(api_key=OPENAI_API_KEY, base_url=GMS_BASE_URL)


########################################################################################
######################                 면접 답변 피드백             ###################### 
######################           API SCHEMA & PROMPT 정리          ###################### 
########################################################################################

# 1. 스키마 정의
FEEDBACK_SCHEMA = {
    "type": "object",
    "additionalProperties": False,
    "properties": {
        "answer": {
            "type": "string",
            "description": "주어진 답변의 오타와 띄어쓰기, STT의 잘못된 출력을 수정하여 반환"
        },
        # "feedback"를 string으로 두는 게 가장 단순/견고함
        "feedback": {
            "type": "string",
            "description": "주어진 질문과 답변에 대한 따뜻하지만 구체적인 조언 형태의 피드백"
        }
    },
    "required": ["answer","feedback"],
}


# 시스템 프롬프트 정확한 의미를 가지는
FEEDBACK_SYSTEM_PROMPT = """
너는 IT 직무 면접 코치다.   
입력으로 '면접 질문'과 '지원자 답변'이 주어진다.

answer 목표:
- STT 전사를 최대한 보존하는 것이 목표이므로 주어진 답변의 문장 구성을 해치지 않는다.
- STT 전사의 오탈자와 띄어쓰기 등을 수정하여 답변으로 반환한다.
- STT가 잘못 인식한 듯한 연속적으로 반복되는 단어를 제거한다.
- STT가 잘못 생성한 듯한 의미의 문장을 제거한다.(ex. MBC ㅇㅇㅇ기자입니다. 등.)

feedback 목표 :
- 답변의 강점/부족한 점을 짚고, 더 나아지기 위한 구체적 개선 조언을 ~다가 아닌 ~요로 끝나는 따뜻한 톤으로 제공한다.
- 사실이 불명확한 부분은 단정하지 말고, 확인 질문/가정 형태로 표현한다.
- 가독성이 좋게, 문단과 단락을 나눠서 제공한다.

출력 규칙(중요):
- 반드시 JSON Schema를 엄격히 준수한다.
- 추가 키 금지, JSON 1개만 출력.
""".strip()

# user 프롬프트
FEEDBACK_USER_PROMPT = """
[면접 질문과 답변]
질문: {question}
답변: {answer}
""".strip()

def generate_feedback(question: str, answer: str) -> dict:
    client = get_ai_client()

    resp = client.responses.create(
        model=OPENAI_MODEL,
        input=[
            {"role": "system", "content": FEEDBACK_SYSTEM_PROMPT},
            {"role": "user", "content": FEEDBACK_USER_PROMPT.format(question=question, answer=answer)},
        ],
        text={
            "format": {
                "type": "json_schema",
                "name": "interview_feedback",
                "strict": True,
                "schema": FEEDBACK_SCHEMA,
            }
        },
        # 필요하면 temperature 조절
        # temperature=0.4,
    )

    raw = _safe_json_text(resp.output_text)
    try:
        return json.loads(raw)
    except Exception:
        return {"answer":answer, "feedback": raw}