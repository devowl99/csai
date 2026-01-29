FROM python:3.11-slim

WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    TZ=Asia/Seoul
    
# 1) OS 패키지: ffmpeg(webm/opus 디코딩) + libsndfile(soundfile 런타임)
RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg \
    libsndfile1 \
    && rm -rf /var/lib/apt/lists/*

# 2) 의존성 설치 (캐시 효율 위해 requirements 먼저)
COPY requirements_linux.txt /app/requirements.txt

RUN pip install --no-cache-dir -U pip

# 3) torch/torchaudio는 EC2 CPU이므로 CPU wheel 강제 설치
#    (requirements.txt에 torch/torchaudio가 있어도 상관 없지만,
#     여기서 먼저 설치해두면 +cuXXX 같은 윈도우 핀이 있어도 회피 가능)
RUN pip install --no-cache-dir \
    torch==2.8.0 torchaudio==2.8.0 \
    --index-url https://download.pytorch.org/whl/cpu

# 4) 나머지 패키지 설치
RUN pip install --no-cache-dir -r /app/requirements.txt

# 5) 소스 복사
#    ⚠️ .env는 보통 복사하지 않는 게 정석 (아래 .dockerignore 참고)
COPY . /app

EXPOSE 8000

# main.py에 app = FastAPI()가 정의되어 있다는 가정
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
