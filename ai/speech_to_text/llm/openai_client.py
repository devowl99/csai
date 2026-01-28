import os
from pathlib import Path
import getpass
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
            "isIT": {"type": "boolean", "description": "IT 직군 적합 여부"},
            "soft_skill": {
                "type": "array",
                "items": {"type": "string"},
                "description": "isIT=True일 때, 요즘 현업에서 많이 쓰는 직무역량 관련 소프트 skills"
            },
            "hard_skill": {
                "type": "array",
                "items": {"type": "string"},
                "description": "isIT=True일 때, 요즘 직무, 현업에서 많이 쓰는 hard 스킬(ex. python, SQL, Spring Boot과 같은 skill) stacks 나열"
            },
            "questions": {
                "type": "array",
                "items": {"type": "string"},
                "minItems": 0,
                "maxItems": 5,
                "description": "해당 직무역량에서 나올 수 있는 IT 면접질문 5-15개(또는 isIT=False면 빈 배열)"
            }
        },
        "required": ["isIT", "soft_skill", "hard_skill","questions"]
    }


# 시스템 프롬프트
QUESTION_SYSTEM_PROMPT = """
너는 IT에 관한 NCS(국가직무능력표준) 직무 분류/직무역량을 잘 이해하고 있는 전문가다.
IT 업무를 조금이라도 사용하는 직무의 면접에 나올 수 있는 질문들을 생성한다.
입력으로 여러 NCS 분류(대분류/중분류/소분류/직무)와 능력단위 텍스트가 주어진다.

출력은 반드시 JSON Schema를 엄격히 준수한다(추가 키 금지, 1개의 JSON만 출력).
규칙:
- soft_skill, hard_skill, NCS 분류를 읽고 실제 면접에서 나올 법한 형태(아래 참고)로 구체적으로 작성한다.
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

- questions는 50개 이상을 생성해야하고 주어지는 soft_skill, hard_skill, NCS 직무를 바탕으로 실제 면접에서 나올 법한 형태로 구체적으로 작성.
- 답변이 어려울 땐 web_search tool을 활용하여 답변.
"""
# user 프롬프트
QUESTION_USER_PROMPT = """
다음 정보를 바탕으로 결과 JSON을 만들어줘.

[분류]
대분류: {l_cls}
중분류: {m_cls}
소분류: {s_cls}
직무: {jobdo}
능력단위(세부업무): {jobdo_detail}
soft_skill:{soft_skill}
hard_skill:{hard_skill}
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
            "isIT": {"type": "boolean", "description": "IT 직군 적합 여부"},
            "soft_skill": {
                "type": "array",
                "items": {"type": "string"},
                "description": "isIT=True일 때, 요즘 현업에서 많이 쓰는 직무역량 관련 소프트 skills"
            },
            "hard_skill": {
                "type": "array",
                "items": {"type": "string"},
                "description": "isIT=True일 때, 요즘 직무, 현업에서 많이 쓰는 hard 스킬(ex. python, SQL, Spring Boot과 같은 skill) stacks 나열"
            },
            "questions": {
                "type": "array",
                "items": {"type": "string"},
                "minItems": 0,
                "maxItems": 5,
                "description": "해당 직무역량에서 나올 수 있는 IT 면접질문 5-15개(또는 isIT=False면 빈 배열)"
            }
        },
        "required": ["isIT", "soft_skill", "hard_skill","questions"]
    }


# 시스템 프롬프트
TOPIC_SYSTEM_PROMPT = """
너는 NCS(국가직무능력표준) 직무 분류/직무역량을 정리하는 전문가다.
그리고 IT 업무를 조금이라도 사용하는 직무는 필요한 skill을 정리한다.
입력으로 NCS 분류(대분류/중분류/소분류/직무)와 능력단위 텍스트가 주어진다.

출력은 반드시 JSON Schema를 엄격히 준수한다(추가 키 금지).
규칙:
- isIT 판단: 해당 직무가 IT/소프트웨어/데이터/AI/클라우드/보안/네트워크/시스템/개발/IT기획/IT운영/프로그래밍 작업단위를 조금이라도 포함하고 있으면 True, 아니면 False.
- isIT=False이면 soft_skill=[], hard_skill=[], questions=[] 로 반드시 빈 배열을 반환.
- isIT=True이면 soft_skill에는 5~15개 내외로 "최근 현업에서 흔히 쓰는" soft skills 직무역량과 연결되게 정리.
- isIT=True이면 hard_skill에는 5~15개 내외로 "최근 현업에서 흔히 쓰는" hard skill stack들을 나열. 
- questions는 isIT=True일 때만 10개를 채우고, 실제 면접에서 나올 법한 형태로 구체적으로 작성(상황/트레이드오프/설계/장애대응 포함).
- 직무역량은 입력에서 제공된 항목을 우선 사용하되, 지나치게 포괄적이면 핵심 역량을 6~12개 정도로 재정리한다.
- 답변이 어려울 땐 web_search tool을 활용하여 답변.
"""
# user 프롬프트
QUESTION_USER_PROMPT = """
다음 NCS 정보를 분석해서 결과 JSON을 만들어줘.

[분류]
대분류: {대분류}
중분류: {중분류}
소분류: {소분류}
직무: {세분류}
능력단위(세부업무): {세부업무}
""".strip()










