import os
import sys
import json
from functools import lru_cache
from pathlib import Path
from dotenv import load_dotenv
from openai import OpenAI
from pydantic import BaseModel
from tqdm import tqdm
from pprint import pprint
import copy
from openai import AsyncOpenAI
import os
import getpass
import asyncio


# .env 파일을 읽어 환경 변수로 설정
BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")  # 프로젝트 폴더의 .env.example에 환경변수 입력
# GMS KEY를 입력하는 단계입니다. 실제 서비스에서는 환경변수나 KMS를 활용하세요!
if not os.environ.get("OPENAI_API_KEY"):
  os.environ["OPENAI_API_KEY"] = getpass.getpass("GMS KEY를 입력하세요: ")


"""

"""

# 저장된 직무 정보 data json 파일을 로드
save_path = BASE_DIR / "jobdo_NCS.json"
result_path = BASE_DIR / "jobdo_NCS_gen.json"
with open(save_path, 'r', encoding='UTF-8') as file:
    # json.load() 함수로 파일 내용을 파이썬 객체(딕셔너리, 리스트 등)로 변환
    NCS_data = json.load(file)


@lru_cache(maxsize=1)
def get_ai_client():
    """
    AI Client Singleton instance 생성

    parameter () : None
    return OpenAI : OpenAI 객체
    """
    print("Singleton AI Client를 생성합니다....")
    return OpenAI(base_url="https://gms.ssafy.io/gmsapi/api.openai.com/v1")#OpenAI(api_key=GMS_APIKEY)


def gen_skillstack():
    """
    NCS 기반 직무 정보 데이터에서 각 직무에 대한 skill stack, 면접 질문 list를 생성하는 함수.
    dictionary에 대,중,소,세분류(직무)를 key로써 계층적으로 저장.
    세분류(직무)에 대해 IT직군인지 여부와 hard, soft skill, 면접 질문 리스트를 openai api로 생성.
    

    Args:
        None 
    Returns:
        data (dict): 직무단위명에 대한 dict 반환
    """
    # 1. 스키마 정의
    NCS_SCHEMA = {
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
    system_prompt = """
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
    user_prompt = """
    다음 NCS 정보를 분석해서 결과 JSON을 만들어줘.

    [분류]
    대분류: {대분류}
    중분류: {중분류}
    소분류: {소분류}
    직무: {세분류}
    능력단위(세부업무): {세부업무}
    """.strip()

    # 2. 클라이언트 생성
    ai_client = get_ai_client()
    messages = [
        {
            "role": "system",
            "content": system_prompt,
        }
    ]

    A_level = list(NCS_data.keys())
    for A in tqdm(A_level, desc='A Level', position=0):
        B_level = list(NCS_data[A].keys())
        for B in tqdm(B_level, desc='B Level', position=1, leave=False):
            C_level = list(NCS_data[A][B].keys())
            for C in tqdm(C_level, desc='C Level', position=2, leave=False):
                jobdos = list(NCS_data[A][B][C].keys())
                for jobdo in tqdm(jobdos, desc='D Level', position=3, leave=False):
                    tmp_data = NCS_data[A][B][C][jobdo]
                    jobdo_details = list(tmp_data.keys())
                    jobdo_desc = ''
                    for jobdo_detail in jobdo_details:
                        desc = tmp_data[jobdo_detail]["desc"]
                        jobdo_desc += f'{jobdo_detail} : {desc}\n'
                    
                    payload_user = user_prompt.format(
                        대분류=A,
                        중분류=B,
                        소분류=C,
                        세분류=jobdo,
                        세부업무=jobdo_desc,
                        )

                    resp = ai_client.responses.create(
                        model="gpt-5-mini",
                        input=[
                            {"role": "system", "content": system_prompt},
                            {"role": "user", "content": payload_user},
                        ],
                        text={
                            "format": {
                                "type": "json_schema",
                                "name": "ncs_it_enrichment",
                                "strict": True,
                                "schema": NCS_SCHEMA
                                # "name": "ncs_it_schema",
                                # "json_schema": NCS_SCHEMA
                            }
                        },
                    )
                    json_text = resp.output_text
                    raw = json_text.strip()

                    decoder = json.JSONDecoder()
                    obj, idx = decoder.raw_decode(raw)  # obj: 첫 JSON, idx: JSON이 끝난 위치

                    
                    # tail = raw[idx:].strip()
                    # if tail:
                    #     # 로그로만 남기고 무시
                    #     print("WARN: trailing text after JSON (ignored):", tail[:200])

                    json_data = obj

                    for key in json_data.keys():
                        NCS_data[A][B][C][jobdo][key] = json_data[key]

                    if json_data["isIT"]:
                        print('-'*120)
                        print(jobdo)
                        print('-'*30)
                        pprint(json_data)
                        print('-'*120)
                    
                    
        with open(result_path, "w", encoding="utf-8") as f:
            json.dump(NCS_data, f, ensure_ascii=False, indent="\t")
    
    return NCS_data


#gen_skillstack()


def data_filtering(data_path:str) -> dict:
    """
    생성한 NCS 기반 직무 정보 데이터의 skill stack, 면접 질문 list를 IT 직군만 filtering.
    dictionary에 대,중,소,세분류(직무)를 key로써 계층적으로 저장.
    

    Args:
        path (str): 생성된 NCS 기반 직무 정보 데이터의 skill stack, 면접 질문 list의 path
    Returns:
        data (dict): IT 직군관련 직무만 필터링 된 직무단위명에 대한 dict 반환
    """
    # 저장된 직무 정보 gen data json 파일을 로드
    result_path = BASE_DIR / "jobdo_NCS_filtering.json"
    with open(data_path, 'r', encoding='UTF-8') as file:
        # json.load() 함수로 파일 내용을 파이썬 객체(딕셔너리, 리스트 등)로 변환
        NCS_data_gen = json.load(file)
    
    new_data = {}
    A_cnt = 0
    B_cnt = 0
    C_cnt = 0
    D_cnt = 0
    # 대분류
    for major_k, major_v in NCS_data_gen.items():  # 대분류
        new_major = {}

        for mid_k, mid_v in major_v.items():  # 중분류
            new_mid = {}

            for sub_k, sub_v in mid_v.items():  # 소분류
                new_sub = {}

                for detail_k, detail_v in sub_v.items():  # 세분류
                    # detail_v 는 dict이고, 여기 안에 isIT 있음
                    if detail_v.get("isIT") is True:
                        # deepcopy로 안전하게 복사
                        D_cnt += 1
                        new_sub[detail_k] = copy.deepcopy(detail_v)

                # 세분류가 하나라도 살아있으면 소분류 유지
                if new_sub:
                    C_cnt += 1
                    new_mid[sub_k] = new_sub

            # 소분류가 하나라도 살아있으면 중분류 유지
            if new_mid:
                B_cnt += 1
                new_major[mid_k] = new_mid

        # 중분류가 하나라도 살아있으면 대분류 유지
        if new_major:
            A_cnt += 1
            new_data[major_k] = new_major

    print('대분류 : ',A_cnt,'개')
    print('중분류 : ',B_cnt,'개')
    print('소분류 : ',C_cnt,'개')
    print('세분류(직무) : ',D_cnt,'개')

    with open(result_path, "w", encoding="utf-8") as f:
        json.dump(new_data, f, ensure_ascii=False, indent="\t")
    
    return new_data


data_filtering(result_path)