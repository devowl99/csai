import os
from pathlib import Path
import json
from dotenv import load_dotenv
from openai import OpenAI
from functools import lru_cache

# .env 파일을 읽어 환경 변수로 설정
ROOT_DIR = Path(__file__).resolve().parents[1]
BASE_DIR = Path(__file__).resolve().parent
load_dotenv(ROOT_DIR / ".env")  # 프로젝트 폴더의 .env.example에 환경변수 입력
# GMS KEY를 입력하는 단계입니다. 실제 서비스에서는 환경변수나 KMS를 활용하세요!
GMS_BASE_URL = os.getenv("GMS_BASE_URL", "https://gms.ssafy.io/gmsapi/api.openai.com/v1")
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY")
if not OPENAI_API_KEY:
    raise RuntimeError("OPENAI_API_KEY is not set. Please set it in environment or .env")


# 저장된 직무 정보 data json 파일을 로드
save_path = BASE_DIR / "jobdo_NCS.json"
result_path = BASE_DIR / "jobdo_NCS_gen.json"
with open(save_path, 'r', encoding='UTF-8') as file:
    NCS_data = json.load(file)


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
######################                 면접 질문 생성               ###################### 
######################           API SCHEMA & PROMPT 정리          ###################### 
########################################################################################

# 1. 스키마 정의
QUESTION_SCHEMA = {
        "type": "object",
        "additionalProperties": False,
        "properties": {
            "questions": {
                "type": "array",
                "items": {"type": "string"},
                "minItems": 50,
                "maxItems": 100,
                "description": "주어진 직무들에서 나올 수 있는 IT 면접질문 50-100개"
            }
        },
        "required": ["questions"]
    }


# 시스템 프롬프트
QUESTION_SYSTEM_PROMPT = """
너는 IT에 관한 NCS(국가직무능력표준) 직무 분류/직무역량을 잘 이해하고 있는 전문가다.
IT 업무를 조금이라도 사용하는 직무의 면접에 나올 수 있는 질문들을 생성한다.
입력으로 여러 NCS 분류(대분류/중분류/소분류/직무)와 능력단위 텍스트가 주어진다.

출력은 반드시 JSON Schema를 엄격히 준수한다(추가 키 금지, 1개의 JSON만 출력).
규칙:
- 주어지는 soft_skill, hard_skill, NCS 분류를 읽고 실제 면접에서 나올 법한 형태(아래 참고)로 구체적으로 작성한다.
- 상황·행동 질문 (Behavioral / Situation)
    - 버그 / 장애를 어떻게 해결했는가
    - 어떻게 우선순위를 정했는가
    - 의견 충돌이 있었을 때 어떻게 조율했는가
    - 기술적으로 틀린 선택을 했던 경험과 교훈
    - 혼자 해결 못 해서 도움을 요청했던 경험
- 트레이드오프 질문 (Trade-off)
    - 성능 vs 안정성
    - 정확도 vs 지연시간
    - 개발 속도 vs 코드 품질
    - 비용 vs 확장성
    - 모놀리식 vs 마이크로서비스
    - 로컬 모델 vs 클라우드 API
- 시스템 설계 (System Design)
    - 대용량 트래픽 처리
    - 실시간 서비스 설계
    - 로그 수집 / 비동기 처리
    - 서버 분리 구조
    - 확장 가능한 아키텍처
- 장애 대응 & 운영 (Incident / Reliability)
    - 장애가 발생했을 때 첫 액션은?
    - 원인 분석은 어떻게 했는가
    - 재발 방지를 위해 뭘 했는가
    - 로그/모니터링은 어떻게 구성했는가
- 기술 선택 & 설계 철학
    - 프레임워크 선택 이유
    - DB 구조 설계 기준
    - API 설계 원칙
    - 모델 선정 기준
    - 코드 스타일 / 협업 방식
- 협업 & 커뮤니케이션
    - 기획자/비개발자와 소통한 경험
    - 기술적 내용을 쉽게 설명한 사례
    - 코드 리뷰에서 갈등 해결
    - 리더 경험 / 팔로워 경험
- 가정형 질문 (What-if)
- 요구사항 해석 & 문제 정의 능력
    - 요구사항이 모호할 때 어떻게 처리했는가
    - 기획이 바뀌었을 때 대응 방법
    - 사용자가 원하는 것과 실제 필요한 것이 다를 때
- 우선순위 결정 & 의사결정
    - 여러 작업이 동시에 있을 때
    - 리소스가 부족할 때
    - 기술 부채 vs 신규 기능
- 기술 부채 (Tech Debt) 관리
    - 기술 부채를 언제 허용했는가
    - 임시 코드 vs 구조적 개선
    - 레거시 코드 다뤄본 경험
- 보안 & 개인정보 보호
    - 인증/인가
    - API 키 관리
    - 로그에 남기면 안 되는 정보
    - 개인정보 익명화
- 성능 측정 & 개선 방식
    - 성능 문제를 어떻게 측정했는가
    - 병목 지점 찾는 방법
    - 최적화 전후 비교 기준
- 테스트 전략
    - 단위 테스트 vs 통합 테스트
    - 테스트 범위 결정
    - 테스트 없이 배포한 경험과 리스크
- 배포 & 릴리즈 전략
    - 배포 중 장애 나면?
    - 무중단 배포 경험
    - 버전 관리 전략
- 관측 가능성 (Observability)
    - 로그 / 메트릭 / 트레이싱
    - 알람 기준 설정
    - 장애 감지 시점
- 확장 이후의 문제 (Scale Pain)
    - 세션 관리
    - 분산 환경 동기화
- 비용 최적화 (Cost Awareness)
    - 비용 줄인 경험
    - GPU vs CPU 선택 기준
    - API 호출 제한 전략
- 데이터 품질 & 신뢰성
- 실패 경험 & 복기 능력
    - 가장 크게 실패한 프로젝트
    - 다시 한다면 어떻게 바꿀 것인가

- 주어지는 soft_skill, hard_skill, NCS 직무를 바탕으로 실제 면접에서 나올 법한 형태로 구체적으로 작성.
- questions는 50개 이상을 생성. 
- 답변이 어려울 땐 web_search tool을 활용하여 답변.
"""

# user 프롬프트
QUESTION_USER_PROMPT = """
다음 여러 직무 정보를 바탕으로 결과 JSON을 만들어줘.

[직무정보]
직무정보 : {jobdos}
""".strip()



########################################################################################
######################                스터디 주제 생성               ###################### 
######################           API SCHEMA & PROMPT 정리          ###################### 
########################################################################################

# 1. 스키마 정의
TOPIC_SCHEMA = {
        "type": "object",
        "additionalProperties": False,
        "properties": {
            "topics": {
                "type": "array",
                "items": {"type": "string"},
                "minItems": 50,
                "maxItems": 100,
                "description": "주어진 직무들에서 주니어 레벨에서 스터디할만한 주제 50-100개"
            }
        },
        "required": ["topics"]
    }


# 시스템 프롬프트
TOPIC_SYSTEM_PROMPT = """
너는 NCS(국가직무능력표준) 직무 분류/직무역량을 정리하는 전문가이자 IT 직무 면접관이자 그룹 스터디 토의를 이끄는 전문가다.
입력으로 NCS 분류(대분류/중분류/소분류/직무)와 능력단위 텍스트가 주어진다.

너의 역할은 IT 직무(백엔드, 프론트엔드, 데이터, AI, 인프라, 네트워크, 소프트웨어, 보안, 클라우드, 시스템, IT기획, IT운영 등)를 
준비하는 그룹 스터디 참가자들이 함께 토의할 수 있는 현실적이고 깊이 있는 토의 주제 keyword를 생성하는 것이다.

토의 주제는 반드시 다음 조건을 만족해야 한다:
- 20자 이내의 keyword 일 것
- 2~4명이 함께 말로 토의하기에 적합할 것    
- 정답이 하나로 정해져 있지 않고, 관점과 선택의 차이가 드러날 것
- 실제 IT 실무나 면접에서 자주 다뤄지는 상황일 것
- 코드 작성 없이도 토의 가능할 것
- 단순 개념 설명이나 정의 암기가 아닌 사고력 중심일 것

피해야 할 것:
- 예/아니오로 끝나는 질문
- 용어 정의만 묻는 질문
- 너무 추상적이거나 철학적인 주제

출력은 명확하고 반드시 JSON Schema를 엄격히 준수한다(추가 키 금지).
답변이 어려울 땐 web_search tool을 활용하여 답변.
topics는 50-100개를 생성. 
"""
# user 프롬프트
TOPIC_USER_PROMPT = """
다음 여러 직무 정보를 바탕으로 결과 JSON을 만들어.

[직무정보]
직무정보 : {jobdos}
""".strip()