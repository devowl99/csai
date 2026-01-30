FROM python:3.11-slim

WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    TZ=Asia/Seoul

# (선택) HTTPS 통신 안정성용
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/*

# 1) Python 의존성 설치 (캐시 최적화)
# 파일명이 requirements_linux.txt 기준
COPY requirements_linux.txt /app/requirements.txt

RUN pip install --no-cache-dir -U pip \
 && pip install --no-cache-dir -r /app/requirements.txt

# 2) 소스 코드 복사
COPY . /app

EXPOSE 8000

# ✅ main.py에 app = FastAPI()가 정의되어 있음
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
