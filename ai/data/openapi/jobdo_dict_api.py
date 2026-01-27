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
<고용24 - 직무정보 API - 직무데이터사전 api 데이터 처리 가이드>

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
save_path = BASE_DIR / "jobdo_NCS.json"

# dotenv를 활용하여 API 키 가져오기
JOBDO_APIKEY1 = os.getenv("JOBDO_APIKEY1")
JOBDO_APIKEY2 = os.getenv("JOBDO_APIKEY2")
JOBDO_APIKEY3 = os.getenv("JOBDO_APIKEY3")
JOBDO_APIKEY4 = os.getenv("JOBDO_APIKEY4")
JOBDO_APIKEY5 = os.getenv("JOBDO_APIKEY5")
JOBDO_APIKEYs = [
    JOBDO_APIKEY1,
    JOBDO_APIKEY2,
    JOBDO_APIKEY3,
    JOBDO_APIKEY4,
    JOBDO_APIKEY5,
    ]


def fetch_NCS_jobdo_keyword_data(word:str = "네트워크") -> list[dict]:
    """
    keyword로 직무 정보를 조회하고 반환하는 함수

    Args:
        word (str) : open API parameters 
    Returns:
        data (list[dict]): 직무단위명에 대한 데이터 리스트 반환
    """
    limit = 5

    API_URL = f"https://www.work24.go.kr/cm/openApi/call/wk/callOpenApiSvcInfo215L11.do?authKey={JOBDO_APIKEY}&word={word}&limit={limit}&returnType=JSON"
        
    # 최종 데이터 저장 할 data
    data = []
    # [ requests 문서를 참고하여 HTTP GET 요청 보내는 코드 작성하기 ]
    ex_response = requests.get(API_URL)#, params=ex_params)  # .json()
    
    json_data = ex_response.json()
    pprint(json_data)
    data = list(set(data))
    return data




def fetch_NCS_jobdo_codes_data() -> list[dict]:
    """
    NCS 기반 직무 정보 데이터를 API로 저장하는 함수
    대,중,소,세 분류, 직무 정보로 나뉘어 있으며 API에서 세분류명을 제공해야하는데, 제공하지 않는다
    dictionary에 대,중,소,직무를 key로써 계층적으로 저장

    Args:
        word (str) : open API parameters 
    Returns:
        data (dict): 직무단위명에 대한 dict 반환
    """
    limit = 100
    # 최종 데이터 저장 할 data
    data = dict()
    # 대분류
    A = [1, 3, 4, 5, 6, 8, 10, 14, 19, 20]
    # 중분류
    B = [
        [1],
        [1, 2],
        [3],
        [2],
        [1],
        [3],
        [2],
        [2, 6],
        [1, 3],
        [1, 2, 3]
    ]
    # 소분류
    C = [
        [[1]],
        [range(1,7),range(1,4)],
        [[2]],
        [[3]],
        [[1]],
        [[2]],
        [[3, 4]],
        [[3],[4]],
        [[4],[1,2,3,4,5,8,9,10]],
        [range(1,12),range(1,5),range(1,4)]
    ]
    # 세분류
    D = [
        [[[2]]],
        [[range(1,6),range(1,5),range(1,4),range(1,6),range(1,4),range(1,7)],[range(1,4),range(1,5),range(1,4)]],
        [[range(1,4)]],
        [[range(1,3)]],
        [[[14]]],
        [[[5,6,8,9]]],
        [[[2],[3]]],
        [[[4]],[[2]]],
        [[[2]],[[1,2],[3],[3],[3],[3],[3,4],[4],[5,6,7]]],
        [[range(1,9),range(1,18),range(1,7),range(1,5),range(1,3),
          range(1,17),range(1,8),range(1,4),range(1,4),range(1,4),
          range(1,4)], 
          [range(1,11),range(1,7),range(1,20),range(1,4)], 
          [range(1,3),range(1,6),range(1,7)]],
    ]

    D_label = [
        [[["프로젝트관리"]]],
        [[["창구사무","기업영업","PB영업","카드영업","여신전문금융영업"],
          ["여수신상품개발","투자상품개발","연금상품개발","카드상품개발"],
          ["개인신용분석","기업신용분석","여신심사"],
          ["펀드운용","주식·채권운용","파생상품운용","대체투자","신탁자산관리"],
          ["결제","채권추심","리스크관리"],
          ["증권거래업무","외환·파생업무","인수업무","증권상장업무","외화조달·외화대출업무","무역금융업무"]],
          [["보험동향분석","보험상품개발","보험계리"],
           ["보험모집","보험계약심사","보험계약·보전","위험관리"],
           ["재물손해사정","차량손해사정","신체손해사정"]]],
        [[["이러닝시스템개발","이러닝콘텐츠개발","이러닝과정(process)운영"]]],
        [[["스마트재난위험예측","스마트재난관리설계"]]],
        [[["의료정보관리"]]],
        [[["게임콘텐츠제작","애니메이션콘텐츠제작","캐릭터콘텐츠제작","스마트문화앱콘텐츠제작"]]],
        [[["부동산정보제공"],["감정평가가격정보제공"]]],
        [[["공간정보융합서비스"]],
         [["지능형교통체계(ITS) 운영 및 유지관리"]]],
        [[["지능형전력망설비소프트웨어"]],
         [["가전기기시스템소프트웨어개발","가전기기응용소프트웨어개발"],
          ["산업용전자기기소프트웨어개발"],
          ["정보통신기기소프트웨어개발"],
          ["전자응용기기소프트웨어개발"],
          ["전자부품소프트웨어개발"],
          ["로봇소프트웨어개발","로봇지능개발"],
          ["의료기기연구개발"],
          ["광학소프트웨어응용","광센서기기개발","광의료기기개발"]]],
        [[["정보기술전략","정보기술컨설팅","정보기술기획","SW제품기획","빅데이터분석","IoT융합서비스기획","빅데이터기획","핀테크기술기획"],
          ["SW아키텍처","응용SW엔지니어링","임베디드SW엔지니어링","DB엔지니어링","NW엔지니어링","보안엔지니어링","UI/UX엔지니어링","시스템SW엔지니어링","빅데이터플랫폼구축","핀테크엔지니어링","데이터아키텍처","IoT시스템연동","인프라스트럭쳐아키텍처구축","클라우드솔루션아키텍처","클라우드인프라스트럭쳐엔지니어링","PaaS엔지니어링","AIoT운영플랫폼구축"],
          ["IT시스템관리","IT기술교육","IT기술지원","빅데이터운영·관리","IoT시스템운영·관리","데이터거래관리"],
          ["IT프로젝트관리","IT품질보증","IT테스트","IT감리"],
          ["IT기술영업","IT마케팅"], #·
          ["정보보호관리운영","정보보호진단·분석","보안사고분석대응","정보보호암호·인증","영상정보처리","생체인식(바이오인식)","","디지털포렌식","영상정보보안·운영","","OT보안","클라우드보안관리·운영","","정보보호제품시험·평가","SW공급망보안","모빌리티보안"],
          ["인공지능플랫폼구축","인공지능서비스기획","인공지능모델링","인공지능서비스운영관리","인공지능서비스구현","인공지능학습데이터구축","생성형AI엔지니어링"],
          ["블록체인분석·설계","블록체인구축·운영","블록체인서비스기획"],
          ["스마트물류체계기획","스마트물류플랫폼구축","스마트물류통합관리"],
          ["디지털트윈기획","디지털트윈설계","디지털트윈구축"],
          ["개인정보보호관리운영","개인정보가명익명처리","개인정보인증평가"]],#· 
          [["교환시스템구축","구내통신구축","네트워크구축","구내통신설비공사","실감형플랫폼구축","철도정보통신설비공사","도로·교통정보통신설비공사","항해·항만정보통신설비공사","항공·항행정보통신시설공사","클라우드플랫폼구축"],
           ["무선통신시스템구축","전송시스템구축","무선통신망구축","위성통신망구축","IoT통신망구축","공공안전통신망구축"],#·
           ["유선설비접속서비스","전용회선서비스","초고속망서비스","부가네트워크서비스","전보서비스","이동통신서비스","콘텐츠사용자서비스","콘텐츠네트워크서비스","무선초고속인터넷서비스","주파수공용통신","무선호출메시징서비스","위성통신서비스","특수이동통신서비스","인터넷지원서비스","부가통신응용중계서비스","특수부가통신서비스","무선데이터통신서비스","디지털비즈니스지원서비스","실감형통신서비스"],
           ["가상현실콘텐츠제작","실감콘텐츠촬영","증강현실(AR)콘텐츠제작"]], 
          [["중계방송","방송품질관리"],
           ["라디오방송","지상파TV방송","지상파DMB","케이블방송","인터넷멀티미디어방송"],
           ["유무선통합서비스","방송시스템운영","정보시스템운영","방송기술지원서비스","방송장비설치유지보수","소셜미디어방송서비스"]]],
    ]
    cnt = 0
    api_error_cnt = 0
    none_cnt = 0
    JOBDO_APIKEY = JOBDO_APIKEYs[api_error_cnt]
    code = ''
    for i, a in tqdm(enumerate(A), desc='A class', position=0):
        ss_code = str(a)
        if len(ss_code) == 1:
            code += '0' + ss_code
        else: 
            code += ss_code

        for j, b in tqdm(enumerate(B[i]), desc='B class', position=1, leave=False):
            s_code = str(b)
            if len(s_code) == 1:
                code += '0' + s_code
            else: 
                code += s_code

            for k, c in tqdm(enumerate(C[i][j]), desc='C class', position=2, leave=False):
                m_code = str(c)
                if len(m_code) == 1:
                    code += '0' + m_code
                else: 
                    code += m_code
                
                for (d, jobdo_cat4) in tqdm(zip(D[i][j][k], D_label[i][j][k]), desc='D class', position=3, leave=False):
                    # print(i,j,k)
                    l_code = str(d)
                    if len(l_code) == 1:
                        code += '0' + l_code
                    else: 
                        code += l_code
                    
                    for e in tqdm(range(1,45), desc='E class', position=4, leave=False):
                        xl_code = str(e)
                        if len(xl_code) == 1:
                            code += '0' + xl_code
                        else: 
                            code += xl_code
                        code = '2001020401'
                        # [ requests 문서를 참고하여 HTTP GET 요청 보내는 코드 작성하기 ]
                        try:
                            API_URL = f"https://www.work24.go.kr/cm/openApi/call/wk/callOpenApiSvcInfo215L12.do?authKey={JOBDO_APIKEY}&code={code}&limit={limit}&returnType=JSON"
                            ex_response = requests.get(API_URL)#, params=ex_params)  # .json()
                        except:
                            api_error_cnt += 1
                            JOBDO_APIKEY = JOBDO_APIKEYs[api_error_cnt]
                            API_URL = f"https://www.work24.go.kr/cm/openApi/call/wk/callOpenApiSvcInfo215L12.do?authKey={JOBDO_APIKEY}&code={code}&limit={limit}&returnType=JSON"
                            ex_response = requests.get(API_URL)#, params=ex_params)  # .json()
                            print(cnt)
                            
                        json_data = ex_response.json()
                        pprint(json_data)
                        jobdo = list(json_data["result"].keys())
                        code = code[:-2]
                        if len(jobdo) == 0:
                            none_cnt += 1
                            if none_cnt == 9:
                                break
                            else:
                                continue
                        elif len(jobdo)>1: 
                            none_cnt = 0
                            for job_do in jobdo:
                                jobdo_cat1 = json_data["result"][job_do]["job_lcfn"]
                                jobdo_cat2 = json_data["result"][job_do]["job_mcn"]
                                jobdo_cat3 = json_data["result"][job_do]["job_scfn"]
                                jobdo_cat5 = json_data["result"][job_do]["job_sdvn"]
                                job_desc = json_data["result"][job_do]["ablt_def"]
                                data.setdefault(jobdo_cat1,dict())
                                data[jobdo_cat1].setdefault(jobdo_cat2,dict())
                                data[jobdo_cat1][jobdo_cat2].setdefault(jobdo_cat3,dict())
                                data[jobdo_cat1][jobdo_cat2][jobdo_cat3].setdefault(jobdo_cat4,dict())
                                data[jobdo_cat1][jobdo_cat2][jobdo_cat3][jobdo_cat4][jobdo_cat5] = {"desc":job_desc}
                                
                        else:
                            none_cnt = 0
                            jobdo = jobdo[0]
                            jobdo_cat1 = json_data["result"][jobdo]["job_lcfn"]
                            jobdo_cat2 = json_data["result"][jobdo]["job_mcn"]
                            jobdo_cat3 = json_data["result"][jobdo]["job_scfn"]
                            jobdo_cat5 = json_data["result"][jobdo]["job_sdvn"]
                            job_desc = json_data["result"][jobdo]["ablt_def"]
                            data.setdefault(jobdo_cat1,dict())
                            data[jobdo_cat1].setdefault(jobdo_cat2,dict())
                            data[jobdo_cat1][jobdo_cat2].setdefault(jobdo_cat3,dict())
                            data[jobdo_cat1][jobdo_cat2][jobdo_cat3].setdefault(jobdo_cat4,dict())
                            data[jobdo_cat1][jobdo_cat2][jobdo_cat3][jobdo_cat4][jobdo_cat5] = {"desc":job_desc}
                        cnt +=1
                        
                    none_cnt = 0
                    code = code[:-2]
                        
                code = code[:-2]
            code = code[:-2]
        code = code[:-2]
        
    print('*'*100)
    print(len(data.keys()))
    print("total_jobdo : ", cnt)
    with open(save_path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent="\t")
    
    return data


fetch_NCS_jobdo_codes_data()


