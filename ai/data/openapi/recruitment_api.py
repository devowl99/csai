import argparse
import os  # 운영 체제와 상호작용하기 위한 라이브러리
from datetime import date, datetime
from pathlib import Path  # 파일 경로 처리를 위한 라이브러리
from pprint import pprint
from tqdm import tqdm
import requests
import json
from dotenv import load_dotenv
import xmltodict

"""
<고용24 - 채용정보 API - 채용속보 API 처리 가이드>

apiKey	String[필수]	OPENAPI 등록 신청 후 관리자로부터 발급받은 KEY값
pageIndex	Number	페이지
searchJobNm	String	검색어
searchThemeCode	String	직업 테마 코드 ex) searchThemeCode=102428
https://www.career.go.kr/cnet/openapi/themes.json?apiKey=인증키
searchAptdCodes	String	직업 적성유형 코드 ex) searchAptdCodes=104740
https://www.career.go.kr/cnet/openapi/aptds.json?apiKey=인증키
"""

"""
# 직업테마코드 및 직업 적성유형 코드
searchThemeCode = [102420, 102421] # AI/로봇, IT/SW
searchAptdCodes = [104733, 104740] #웹·게임·애니메이션 관련직, IT관련전문직
"""

# .env 파일을 읽어 환경 변수로 설정
BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")  # 프로젝트 폴더의 .env.example에 환경변수 입력
save_path = BASE_DIR / "recruitment.json"

# dotenv를 활용하여 API 키 가져오기
RECRUIT_APIKEY = os.getenv("RECRUIT_APIKEY")

def fetch_worknet_recruitment_data() -> list[dict]:
    """
    
    """
    display = '10'
    # codes = jobcode[0]
    # for i in range(1,len(jobcode)):
    #     code = jobcode[i]
    #     codes += f'|{code}'
    API_URL = f"https://www.work24.go.kr/cm/openApi/call/wk/callOpenApiSvcInfo210L01.do?authKey={RECRUIT_APIKEY}&callTp=L&returnType=XML&startPage=1&display={display}"#&occupation=[{codes}]"
    #API_URL = f'https://www.work24.go.kr/cm/openApi/call/wk/callOpenApiSvcInfo210L21.do?authKey={RECRUIT_APIKEY}&callTp=L&returnType=XML&startPage=1&display=10'#&jobsCd=[{codes}]'
    
    
    # 최종 데이터 저장 할 data
    data = {}
    # [ requests 문서를 참고하여 HTTP GET 요청 보내는 코드 작성하기 ]
    ex_response = requests.get(API_URL)#, params=ex_params)  # .json()
    data_dict = xmltodict.parse(ex_response.content)
    pprint(data_dict)
    

def fetch_worknet_fast_recruitment_data() -> list[dict]:
    """
    worknet의 채용정보-채용속보를 호출하고 저장하는 함수

    Args:
        None 
    Returns:
        data (dict): 채용속보에 대한 dict 반환
    """
    display = '100'
    #API_URL = f"https://www.work24.go.kr/cm/openApi/call/wk/callOpenApiSvcInfo210L01.do?authKey={RECRUIT_APIKEY}&callTp=L&returnType=XML&startPage=1&display={display}"#&occupation=[{codes}]"
    API_URL = f'https://www.work24.go.kr/cm/openApi/call/wk/callOpenApiSvcInfo210L21.do?authKey={RECRUIT_APIKEY}&callTp=L&returnType=XML&startPage=1&display=10'#&jobsCd=[{codes}]'
    
    
    # 최종 데이터 저장 할 data
    data = {}
    # [ requests 문서를 참고하여 HTTP GET 요청 보내는 코드 작성하기 ]
    ex_response = requests.get(API_URL)#, params=ex_params)  # .json()
    data_dict = xmltodict.parse(ex_response.content)
    results = data_dict["dhsOpenEmpInfoList"]["dhsOpenEmpInfo"]
    for result in results:
        recruit_num = str(result["empSeqno"])
        # print(type(recruit_num))
        # print(recruit_num)
        API_URL2 = f"https://www.work24.go.kr/cm/openApi/call/wk/callOpenApiSvcInfo210D21.do?authKey={RECRUIT_APIKEY}&returnType=XML&callTp=D&empSeqno={recruit_num}"
        com_response = requests.get(API_URL2)#, params=ex_params)  # .json()
        detail_dict = xmltodict.parse(com_response.content)
        
        result["detail"] = detail_dict["dhsOpenEmpInfoDetailRoot"]
        data.setdefault(detail_dict["dhsOpenEmpInfoDetailRoot"]['empBusiNm'],list())
        data[detail_dict["dhsOpenEmpInfoDetailRoot"]['empBusiNm']].append(result)
    pprint(data)
    
    with open(save_path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent="\t")

    return data

#fetch_worknet_fast_recruitment_data()
fetch_worknet_recruitment_data()


