import argparse
import os  # 운영 체제와 상호작용하기 위한 라이브러리
from datetime import date, datetime
from pathlib import Path  # 파일 경로 처리를 위한 라이브러리
from pprint import pprint
from tqdm import tqdm
import requests
from dotenv import load_dotenv


"""
<커리어넷 직업백과 api 데이터 처리 가이드>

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


# dotenv를 활용하여 API 키 가져오기
CAREERNET_APIKEY = os.getenv("CAREERNET_APIKEY")

def fetch_job_dict_data(searchThemeCode:list, searchAptdCodes:list) -> list[dict]:
    """
    aptit_name	String	직업군
    work	String	하는 일
    job_cd	String	직업코드
    rel_job_nm	String	관련직업
    job_nm	String	직업명

    을 조회하고 반환하는 함수

    Args:
        searchThemeCode:list, searchAptdCodes:list : open API parameters 
    Returns:
        data (list[dict]): 직업명에 대한 데이터 리스트 반환
    """
    API_URL = "https://www.career.go.kr/cnet/front/openapi/jobs.json"

    # category 유효성
    if searchThemeCode:
        assert '102420' in searchThemeCode or '102421' in searchThemeCode
        
    # 최종 데이터 저장 할 data
    data = []
    for theme in searchThemeCode:
        for aptd in tqdm(searchAptdCodes):
            ex_params = {
                    "apiKey": CAREERNET_APIKEY,  # API 키
                    "searchThemeCode": theme,  # 직업테마코드
                    "searchAptdCodes": aptd # 직업적성코드
                }

            # [ requests 문서를 참고하여 HTTP GET 요청 보내는 코드 작성하기 ]
            ex_response = requests.get(API_URL, params=ex_params)  # .json()
            json_data = ex_response.json()
            job_cnt = json_data["count"]
            if job_cnt>0:
                for i in range(len(json_data["jobs"])):
                    if json_data["jobs"][i].get("rel_job_nm"):
                        rel_jobs = json_data["jobs"][i]["rel_job_nm"]
                        if "," in rel_jobs:
                            rel_jobs = rel_jobs.split(", ")

                        if isinstance(rel_jobs, list):
                            data.extend(rel_jobs)
                        else:
                            data.append(rel_jobs)
                    data.append(json_data["jobs"][i]["job_nm"])
    data = list(set(data))
    return data
job_category_map = {
    104718: "운동 관련직",
    104719: "무용 관련직",
    104720: "안전 관련직",
    104721: "일반운전 관련직",
    104722: "기능직",
    104723: "의복제조 관련직",
    104724: "조리 관련직",
    104725: "이미용 관련직",
    104726: "기타 게임·오락·스포츠 관련직",
    104727: "고급 운전 관련직",
    104728: "공학 기술직",
    104729: "공학 전문직",
    104730: "음악 관련직",
    104731: "악기 관련직",
    104732: "연기 관련직",
    104733: "웹·게임·애니메이션 관련직",
    104734: "미술 및 공예 관련직",
    104735: "기타 특수 예술직",
    104736: "사회서비스직",
    104737: "인문계 교육 관련직",
    104738: "이공계 교육 관련직",
    104739: "의료관련 전문직",
    104740: "IT관련전문직",
    104741: "금융 및 경영 관련직",
    104742: "인문 및 사회과학 관련직",
    104743: "회계 관련직",
    104744: "언어 관련 전문직",
    104745: "작가 관련직",
    104746: "교육관련 서비스직",
    104747: "기획서비스직",
    104748: "매니지먼트 관련직",
    104749: "보건의료 관련 서비스직",
    104750: "사무 관련직",
    104751: "영업관련 서비스직",
    104752: "일반 서비스직",
    104753: "디자인 관련직",
    104754: "영상 관련직",
    104755: "예술기획 관련직",
    104756: "자연친화 관련직",
    104757: "농생명산업 관련직",
    104758: "환경관련 전문직",
    104759: "법률 및 사회활동 관련직",
    104760: "이학 전문직",
}

job_list =fetch_job_dict_data(
    searchThemeCode = ['102420', '102421'], 
    searchAptdCodes = list(job_category_map.keys())
    )
pprint(job_list)
print(len(job_list))

