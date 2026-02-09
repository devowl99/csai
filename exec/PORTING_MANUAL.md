# 포팅 매뉴얼

## 목차
1. [개요](#개요)
2. [시스템 요구사항](#시스템-요구사항)
3. [개발 환경 설정](#개발-환경-설정)
4. [소스 코드 클론](#소스-코드-클론)
5. [빌드 및 배포](#빌드-및-배포)
6. [환경 변수 설정](#환경-변수-설정)
7. [주요 설정 파일](#주요-설정-파일)
8. [배포 시 특이사항](#배포-시-특이사항)

---

## 개요

본 프로젝트는 CS-AI 스터디 플랫폼으로, 다음과 같은 구성요소로 이루어져 있습니다:

- **Backend**: Spring Boot 3.5.9 (Java 17)
- **Frontend**: React 18.3.1 (Vite 6.3.5)
- **AI Server**: FastAPI 0.128.0 (Python 3.x)
- **Database**: MySQL 8.0
- **Cache**: Redis 7
- **Media Server**: LiveKit (latest)
- **Web Server**: Nginx (stable-alpine)

---

## 시스템 요구사항

### 필수 소프트웨어

| 소프트웨어 | 버전 | 용도 |
|-----------|------|------|
| **Java** | 17 이상 | Backend 빌드 및 실행 |
| **Node.js** | 18 이상 | Frontend 빌드 |
| **Python** | 3.x | AI Server 실행 |
| **Docker** | 20.10 이상 | 컨테이너 빌드 및 실행 |
| **Docker Compose** | 2.0 이상 | 멀티 컨테이너 관리 |
| **MySQL** | 8.0 | 데이터베이스 |
| **Redis** | 7 | 세션 및 캐시 저장소 |

### IDE 버전 (권장)

- **IntelliJ IDEA**: 2023.3 이상 (Backend 개발)
- **Visual Studio Code**: 최신 버전 (Frontend 개발)
- **PyCharm**: 2023.3 이상 (AI Server 개발, 선택사항)

---

## 소스 코드 클론

### GitLab 저장소 클론

```bash
# 프로젝트 루트 디렉토리로 이동
cd /path/to/workspace

# GitLab 저장소 클론
git clone <GITLAB_REPOSITORY_URL> S14P11A405

# 프로젝트 디렉토리로 이동
cd S14P11A405
```

**주의사항:**
- GitLab 저장소 URL은 프로젝트 관리자에게 문의
- 필요한 권한(Private 저장소인 경우)이 있는지 확인
- 클론 후 `.env` 파일 및 `application.yml` 파일을 생성해야 함 (아래 환경 변수 설정 참조)

---

## 개발 환경 설정

### 1. Java 설치 및 설정

```bash
# Java 17 설치 확인
java -version

# 출력 예시:
# openjdk version "17.0.x"
# OpenJDK Runtime Environment (build 17.0.x+...)
# OpenJDK 64-Bit Server VM (build 17.0.x+..., mixed mode, sharing)
```

**JVM 설정:**
- **JVM 종류**: OpenJDK 17 또는 Eclipse Temurin 17
- **JVM 버전**: 17 이상
- **권장 메모리**: 최소 2GB 이상
- **타임존 설정**: `-Duser.timezone=Asia/Seoul` (Docker 실행 시 자동 적용)
- **실행 옵션**: `java -Duser.timezone=Asia/Seoul -jar app.jar`

**WAS (Web Application Server):**
- **제품**: Spring Boot Embedded Tomcat
- **버전**: Spring Boot 3.5.9
- **포트**: 8080 (기본값)
- **빌드 도구**: Gradle 8.14.3
- **Java 버전**: 17

### 2. Node.js 설치 및 설정

```bash
# Node.js 18 이상 설치 확인
node -v
npm -v

# 출력 예시:
# v18.x.x
# 9.x.x
```

**웹서버 설정:**
- **제품**: Nginx
- **버전**: stable-alpine (최신 안정 버전)
- **포트**: 80 (컨테이너 내부), 3000 (호스트 매핑)
- **설정 파일**: `fe/nginx.conf`
- **빌드 도구**: Vite 6.3.5
- **Node.js 버전**: 18 이상

### 3. Python 설치 및 설정

```bash
# Python 3.x 설치 확인
python3 --version

# 출력 예시:
# Python 3.10.x
```

### 4. Docker 및 Docker Compose 설치

```bash
# Docker 설치 확인
docker --version
docker-compose --version

# 출력 예시:
# Docker version 20.10.x
# Docker Compose version v2.x.x
```

---


### 3. 전체 시스템 빌드 및 실행 (Docker Compose)

#### 환경 변수 파일 생성

**프로젝트 루트에 `.env` 파일 생성** (gitignore됨)

```bash
# 프로젝트 루트에 .env 파일 생성
cat > .env << EOF
# Database
MYSQL_ROOT_PASSWORD=your_root_password
MYSQL_DATABASE=csai
MYSQL_USER=user
MYSQL_PASSWORD=1234
TZ=Asia/Seoul

# Docker Hub
DOCKER_HUB_ID=your_docker_hub_id

# Backend
SPRING_PROFILES_ACTIVE=prod
SPRING_JPA_HIBERNATE_DDL_AUTO=validate
AI_SERVER_BASE_URL=http://ai:8000
APP_PUBLIC_BASE_URL=https://i14a405.p.ssafy.io
AI_SERVER_INTERNAL_TOKEN=test-internal-token

# LiveKit
LIVEKIT_SERVER_URL=http://livekit:8880
LIVEKIT_API_KEY=devkey
LIVEKIT_API_SECRET=devsecretdevsecretdevsecretdevsecret12
LIVEKIT_KEYS=your_livekit_keys

# Kakao OAuth
KAKAO_REST_API_KEY=your_kakao_rest_api_key
KAKAO_CLIENT_SECRET=your_kakao_client_secret
OAUTH2_REDIRECT_URI=https://i14a405.p.ssafy.io/oauth/success

# Frontend
VITE_API_BASE_URL=https://i14a405.p.ssafy.io
VITE_WS_URL=wss://i14a405.p.ssafy.io
VITE_AI_API_URL=https://i14a405.p.ssafy.io:8000

# AI Server
OPENAI_API_KEY=your_openai_api_key
GMS_BASE_URL=https://i14a405.p.ssafy.io
INTERNAL_TOKEN=test-internal-token
EOF
```

#### Docker Compose 실행

```bash
# 전체 서비스 빌드 및 실행
docker-compose up -d --build

# 로그 확인
docker-compose logs -f

# 특정 서비스만 실행
docker-compose up -d db redis
docker-compose up -d be
docker-compose up -d fe
docker-compose up -d ai
docker-compose up -d livekit
```

---

## 환경 변수 파일 상세

### 1. 프로젝트 루트 `.env` 파일 (Docker Compose용)

**파일 위치:** 프로젝트 루트 디렉토리 (gitignore됨)

**전체 환경 변수 목록:**

```env
# ============================================
# Database 설정
# ============================================
MYSQL_ROOT_PASSWORD=your_root_password
MYSQL_DATABASE=csai
MYSQL_USER=user
MYSQL_PASSWORD=1234
TZ=Asia/Seoul

# ============================================
# Docker Hub 설정
# ============================================
DOCKER_HUB_ID=your_docker_hub_id

# ============================================
# Backend (Spring Boot) 환경 변수
# ============================================
SPRING_PROFILES_ACTIVE=prod
SPRING_JPA_HIBERNATE_DDL_AUTO=validate
AI_SERVER_BASE_URL=http://ai:8000
APP_PUBLIC_BASE_URL=https://i14a405.p.ssafy.io
AI_SERVER_INTERNAL_TOKEN=test-internal-token

# ============================================
# LiveKit 설정
# ============================================
LIVEKIT_SERVER_URL=http://livekit:8880
LIVEKIT_API_KEY=devkey
LIVEKIT_API_SECRET=devsecretdevsecretdevsecretdevsecret12
LIVEKIT_KEYS=your_livekit_keys

# ============================================
# Kakao OAuth 설정
# ============================================
KAKAO_REST_API_KEY=your_kakao_rest_api_key
KAKAO_CLIENT_SECRET=your_kakao_client_secret
OAUTH2_REDIRECT_URI=https://i14a405.p.ssafy.io/oauth/success

# ============================================
# Frontend (React) 환경 변수
# ============================================
VITE_API_BASE_URL=https://i14a405.p.ssafy.io
VITE_WS_URL=wss://i14a405.p.ssafy.io
VITE_AI_API_URL=https://i14a405.p.ssafy.io:8000

# ============================================
# AI Server (FastAPI) 환경 변수
# ============================================
OPENAI_API_KEY=your_openai_api_key
GMS_BASE_URL=https://i14a405.p.ssafy.io
INTERNAL_TOKEN=test-internal-token
```

### 2. Backend `application.yml` 파일 (로컬 개발용)

**파일 위치:** `be/src/main/resources/application.yml` (gitignore됨)

**주요 설정 내용:**

```yaml
spring:
  profiles:
    active: dev

  application:
    name: backend

  datasource:
    url: jdbc:mysql://localhost:3306/csai?serverTimezone=Asia/Seoul&characterEncoding=UTF-8
    username: user
    password: 1234
    driver-class-name: com.mysql.cj.jdbc.Driver

  data:
    redis:
      host: localhost
      port: 6379

  jpa:
    hibernate:
      ddl-auto: update
    properties:
      hibernate:
        format_sql: true
    show-sql: true

  security:
    oauth2:
      client:
        registration:
          kakao:
            client-id: ${KAKAO_REST_API_KEY:your_kakao_rest_api_key}
            client-secret: ${KAKAO_CLIENT_SECRET:your_kakao_client_secret}
            client-authentication-method: client_secret_post
            authorization-grant-type: authorization_code
            redirect-uri: "{baseUrl}/login/oauth2/code/{registrationId}"
            scope:
              - profile_nickname
            client-name: Kakao
        provider:
          kakao:
            authorization-uri: https://kauth.kakao.com/oauth/authorize
            token-uri: https://kauth.kakao.com/oauth/token
            user-info-uri: https://kapi.kakao.com/v2/user/me
            user-name-attribute: id

ai:
  server:
    base-url: http://localhost:8000
    internal-token: test-internal-token
    topic-endpoint: /ai/topics/generate
    question-endpoint: /ai/questions/generate

app:
  public-base-url: http://localhost:8080
  oauth2:
    redirect-uri: ${OAUTH2_REDIRECT_URI:http://localhost:8080/oauth/success}

livekit:
  server:
    url: http://localhost:8880
    api-key: devkey
    api-secret: devsecretdevsecretdevsecretdevsecret12
```

**주의사항:**
- 이 파일은 로컬 개발 환경용 기본값을 포함
- 운영 환경에서는 환경 변수로 오버라이드됨
- Docker 배포 시 별도의 `application.yml` 파일을 마운트하여 사용

**참고:**
- `application.yaml` 파일도 동일한 형식으로 사용 가능 (YAML 확장자 차이만 있음)

### 3. AI Server `.env` 파일 (FastAPI GPU용)

**파일 위치:** `ai/fastapi_gpu/.env` (gitignore됨)

**환경 변수 목록:**

```env
# --------------------
# Paths
# --------------------
PROJECT_ROOT=.
LOG_DIR=./logs

# --------------------
# Spring callback
# --------------------
REPORT_CALLBACK_URL=https://i14a405.p.ssafy.io/internal/reports/callback/chunks
INTERNAL_TOKEN=test-internal-token

# --------------------
# LLM (check your llm/openai_client.py actual env names)
# --------------------
OPENAI_MODEL=gpt-5-mini
OPENAI_API_KEY=your_openai_api_key
GMS_BASE_URL=https://i14a405.p.ssafy.io
```

### 4. AI Server `.env` 파일 (FastAPI CPU용)

**파일 위치:** `ai/fastapi_cpu/.env` (gitignore됨)

**환경 변수 목록:**

```env
OPENAI_API_KEY=your_openai_api_key
GMS_BASE_URL=https://i14a405.p.ssafy.io
```


---

## 환경 변수 설정 요약

### Backend 환경 변수

**주요 환경 변수 목록:**

| 변수명 | 설명 | 예시 값 |
|--------|------|---------|
| `SPRING_DATASOURCE_URL` | MySQL 연결 URL | `jdbc:mysql://db:3306/csai?serverTimezone=Asia/Seoul` |
| `SPRING_DATASOURCE_USERNAME` | DB 사용자명 | `user` |
| `SPRING_DATASOURCE_PASSWORD` | DB 비밀번호 | `1234` |
| `SPRING_DATA_REDIS_HOST` | Redis 호스트 | `redis` |
| `SPRING_PROFILES_ACTIVE` | 활성 프로파일 | `prod` |
| `SPRING_JPA_HIBERNATE_DDL_AUTO` | DDL 자동 생성 옵션 | `validate` (운영) / `update` (개발) |
| `AI_SERVER_BASE_URL` | AI 서버 URL | `http://ai:8000` |
| `APP_PUBLIC_BASE_URL` | 공개 접근 URL | `https://i14a405.p.ssafy.io` |
| `AI_SERVER_INTERNAL_TOKEN` | AI 서버 인증 토큰 | `test-internal-token` |
| `LIVEKIT_SERVER_URL` | LiveKit 서버 URL | `http://livekit:8880` |
| `LIVEKIT_API_KEY` | LiveKit API 키 | `devkey` |
| `LIVEKIT_API_SECRET` | LiveKit API 시크릿 | `devsecretdevsecretdevsecretdevsecret12` |
| `KAKAO_REST_API_KEY` | 카카오 REST API 키 | `your_kakao_rest_api_key` |
| `KAKAO_CLIENT_SECRET` | 카카오 클라이언트 시크릿 | `your_kakao_client_secret` |
| `OAUTH2_REDIRECT_URI` | OAuth2 리다이렉트 URI | `https://i14a405.p.ssafy.io/oauth/success` |

### Frontend 환경 변수

**주요 환경 변수 목록:**

| 변수명 | 설명 | 예시 값 |
|--------|------|---------|
| `VITE_API_BASE_URL` | Backend API 기본 URL | `https://i14a405.p.ssafy.io` |
| `VITE_WS_URL` | WebSocket 연결 URL | `wss://i14a405.p.ssafy.io` |
| `VITE_AI_API_URL` | AI Server API URL | `https://i14a405.p.ssafy.io:8000` |

**설정 방법:**
- 빌드 시: `.env` 파일 또는 빌드 인자로 전달
- 런타임: Docker 컨테이너 환경 변수로 전달

### AI Server 환경 변수

**주요 환경 변수 목록:**

| 변수명 | 설명 | 예시 값 |
|--------|------|---------|
| `OPENAI_API_KEY` | OpenAI API 키 | `your_openai_api_key` |
| `GMS_BASE_URL` | Backend 서버 URL | `https://i14a405.p.ssafy.io` |
| `INTERNAL_TOKEN` | 내부 인증 토큰 | `test-internal-token` |
| `TZ` | 타임존 | `Asia/Seoul` |
| `OPENAI_MODEL` | OpenAI 모델명 (GPU용) | `gpt-5-mini` |
| `REPORT_CALLBACK_URL` | 리포트 콜백 URL (GPU용) | `https://i14a405.p.ssafy.io/internal/reports/callback/chunks` |
| `PROJECT_ROOT` | 프로젝트 루트 경로 (GPU용) | `.` |
| `LOG_DIR` | 로그 디렉토리 (GPU용) | `./logs` |

**참고:** 상세한 환경 변수 파일 내용은 위의 [환경 변수 파일 상세](#환경-변수-파일-상세) 섹션을 참조하세요.

---

## 주요 설정 파일 및 계정 정보

### DB 접속 정보 및 주요 계정이 정의된 파일 목록

다음 파일들에 DB 접속 정보 및 주요 계정 정보가 포함되어 있습니다:

#### 1. 프로젝트 루트 `.env` 파일 (gitignore됨)
**파일 위치:** 프로젝트 루트 디렉토리

**포함된 정보:**
- MySQL Root 비밀번호: `MYSQL_ROOT_PASSWORD`
- MySQL 데이터베이스명: `MYSQL_DATABASE`
- MySQL 사용자명: `MYSQL_USER`
- MySQL 비밀번호: `MYSQL_PASSWORD`
- Docker Hub ID: `DOCKER_HUB_ID`
- LiveKit API 키/시크릿: `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`, `LIVEKIT_KEYS`
- Kakao OAuth 키: `KAKAO_REST_API_KEY`, `KAKAO_CLIENT_SECRET`
- OpenAI API 키: `OPENAI_API_KEY`
- 내부 인증 토큰: `AI_SERVER_INTERNAL_TOKEN`, `INTERNAL_TOKEN`

**상세 내용:** [환경 변수 파일 상세 - 1. 프로젝트 루트 `.env` 파일](#1-프로젝트-루트-env-파일-docker-compose용)

#### 2. Backend `application.yml` 파일 (gitignore됨)
**파일 위치:** `be/src/main/resources/application.yml`

**포함된 정보:**
- MySQL 연결 URL: `spring.datasource.url`
- MySQL 사용자명: `spring.datasource.username`
- MySQL 비밀번호: `spring.datasource.password`
- Redis 호스트/포트: `spring.data.redis.host`, `spring.data.redis.port`
- Kakao OAuth 클라이언트 ID/Secret: `spring.security.oauth2.client.registration.kakao.*`
- AI 서버 URL: `ai.server.base-url`
- AI 서버 내부 토큰: `ai.server.internal-token`
- LiveKit 서버 URL/API 키: `livekit.server.*`

**상세 내용:** [환경 변수 파일 상세 - 2. Backend `application.yml` 파일](#2-backend-applicationyml-파일-로컬-개발용)

#### 3. AI Server `.env` 파일 (FastAPI GPU용) (gitignore됨)
**파일 위치:** `ai/fastapi_gpu/.env`

**포함된 정보:**
- OpenAI API 키: `OPENAI_API_KEY`
- Backend 서버 URL: `GMS_BASE_URL`
- 내부 인증 토큰: `INTERNAL_TOKEN`
- 리포트 콜백 URL: `REPORT_CALLBACK_URL`

**상세 내용:** [환경 변수 파일 상세 - 3. AI Server `.env` 파일 (FastAPI GPU용)](#3-ai-server-env-파일-fastapi-gpu용)

#### 4. AI Server `.env` 파일 (FastAPI CPU용) (gitignore됨)
**파일 위치:** `ai/fastapi_cpu/.env`

**포함된 정보:**
- OpenAI API 키: `OPENAI_API_KEY`
- Backend 서버 URL: `GMS_BASE_URL`

**상세 내용:** [환경 변수 파일 상세 - 4. AI Server `.env` 파일 (FastAPI CPU용)](#4-ai-server-env-파일-fastapi-cpu용)

#### 5. Docker Compose 환경 변수
**파일 위치:** `docker-compose.yml`

**포함된 정보:**
- 모든 서비스의 환경 변수 정의
- `.env` 파일의 변수들을 참조하여 사용

#### 6. Docker Compose Override 파일 (gitignore됨)
**파일 위치:** 프로젝트 루트 디렉토리 `docker-compose.override.yml`

**포함된 정보:**
- 로컬 개발 환경용 Docker Compose 오버라이드 설정
- 로컬 개발 시 필요한 추가 환경 변수나 볼륨 마운트 설정
- 운영 환경에서는 사용하지 않음

**주의사항:**
- 이 파일은 선택사항이며, 로컬 개발 시에만 사용
- 파일이 없어도 정상 동작함

#### 7. Backend Docker Compose 파일 (gitignore됨)
**파일 위치:** `be/docker-compose.yml`

**포함된 정보:**
- Backend 서비스만 독립적으로 실행하기 위한 Docker Compose 설정
- 로컬 개발 시 Backend만 테스트할 때 사용

**주의사항:**
- 루트의 `docker-compose.yml`과는 별개의 파일
- 로컬 개발 시 선택적으로 사용

#### 8. LiveKit 설정 파일 (gitignore됨)
**파일 위치:** `be/livekit.yaml`

**포함된 정보:**
- LiveKit 서버 설정
- API 키 및 시크릿 정보 (환경 변수로 주입 가능)
- 포트 설정
- 미디어 서버 구성

**주의사항:**
- LiveKit 서버를 독립적으로 실행할 때 사용
- Docker Compose를 사용하는 경우 이 파일이 필요하지 않을 수 있음

---

## 주요 설정 파일

### 1. Backend 설정 파일

#### `be/src/main/resources/application.yml` (gitignore됨)
- **용도**: Spring Boot 기본 설정
- **주요 내용**:
  - 데이터소스 설정 (로컬 개발용)
  - Redis 설정
  - JPA/Hibernate 설정
  - OAuth2 설정 (카카오)
  - AI 서버 설정
  - LiveKit 설정

**주의사항:**
- 운영 환경에서는 환경 변수로 오버라이드됨
- Docker 배포 시 `/var/jenkins_home/workspace/CS-AI-Deploy/config/application.yml` 경로로 마운트됨
- 실제 파일 내용은 위의 [환경 변수 파일 상세](#2-backend-applicationyml-파일-로컬-개발용) 섹션 참조

#### `be/build.gradle`
- **용도**: Gradle 빌드 설정
- **주요 내용**:
  - Java 버전: 17
  - Spring Boot 버전: 3.5.9
  - 의존성 관리

### 2. Frontend 설정 파일

#### `fe/package.json`
- **용도**: Node.js 프로젝트 설정
- **주요 내용**:
  - React 버전: 18.3.1
  - Vite 버전: 6.3.5
  - 의존성 목록

#### `fe/nginx.conf`
- **용도**: Nginx 웹서버 설정
- **주요 내용**:
  - 정적 파일 서빙
  - API 프록시 설정
  - WebSocket 프록시 설정
  - SSE 프록시 설정

### 3. AI Server 설정 파일

#### `ai/fastapi_gpu/.env` (gitignore됨)
- **용도**: FastAPI GPU 서버 환경 변수
- **주요 내용**: OpenAI API 키, GMS Base URL, Internal Token 등
- **실제 파일 내용**: 위의 [환경 변수 파일 상세](#3-ai-server-env-파일-fastapi-gpu용) 섹션 참조

#### `ai/fastapi_cpu/.env` (gitignore됨)
- **용도**: FastAPI CPU 서버 환경 변수
- **주요 내용**: OpenAI API 키, GMS Base URL
- **실제 파일 내용**: 위의 [환경 변수 파일 상세](#4-ai-server-env-파일-fastapi-cpu용) 섹션 참조

#### `ai/fastapi_gpu/requirements_linux.txt`
- **용도**: Python 의존성 목록
- **주요 내용**:
  - FastAPI 0.128.0
  - Uvicorn 0.40.0
  - OpenAI 2.16.0
  - Transformers 4.57.6

### 4. Docker 설정 파일

#### `docker-compose.yml`
- **용도**: 멀티 컨테이너 오케스트레이션
- **주요 내용**:
  - 서비스 정의 (db, redis, be, fe, ai, livekit)
  - 네트워크 설정
  - 볼륨 설정
  - 환경 변수 설정

#### `be/Dockerfile`
- **용도**: Backend Docker 이미지 빌드
- **빌드 스테이지**: Gradle 8 + JDK 17
- **실행 스테이지**: Eclipse Temurin 17 JRE

#### `fe/Dockerfile`
- **용도**: Frontend Docker 이미지 빌드
- **빌드 스테이지**: Node.js 18 Alpine
- **실행 스테이지**: Nginx stable-alpine

---

## 배포 시 특이사항

### 1. 포트 설정

**포트 매핑:**

| 서비스 | 컨테이너 포트 | 호스트 포트 | 용도 |
|--------|--------------|------------|------|
| MySQL | 3306 | 3306 | 데이터베이스 |
| Redis | 6379 | 6379 | 캐시/세션 |
| Backend | 8080 | 8080 | Spring Boot API |
| Frontend | 80 | 3000 | Nginx 웹서버 |
| AI Server | 8000 | 8000 | FastAPI |
| LiveKit | 8880-8882 | 8880-8882 | WebRTC 미디어 서버 |

**주의사항:**
- LiveKit 포트는 8000~8999 범위로 설정 (교육기관 네트워크 제약)
- 운영 환경에서는 Nginx 리버스 프록시를 통해 80/443 포트로 접근

### 2. 데이터베이스 초기화

**DDL 자동 생성 설정:**
- 개발 환경: `SPRING_JPA_HIBERNATE_DDL_AUTO=update`
- 운영 환경: `SPRING_JPA_HIBERNATE_DDL_AUTO=validate`

**초기 데이터 시딩:**
- `be/src/main/java/com/ssafy/a405/backend/init/` 패키지의 DataSeeder 클래스들이 자동 실행됨
- 운영 환경에서는 시딩 비활성화 권장

**DB 덤프 파일 위치:**
- `be/src/main/resources/data/` 디렉토리에 JSON 파일들 포함
- 상세 내용은 `exec/DB_덤프파일_최신본.md` 참조

### 3. 환경 변수 파일 생성 필수

**배포 전 필수 작업:**
1. 프로젝트 루트에 `.env` 파일 생성 (위의 [환경 변수 파일 상세](#1-프로젝트-루트-env-파일-docker-compose용) 참조)
2. `be/src/main/resources/application.yml` 파일 생성 (로컬 개발 시)
3. `ai/fastapi_gpu/.env` 파일 생성 (AI 서버 GPU용)
4. `ai/fastapi_cpu/.env` 파일 생성 (AI 서버 CPU용)

**선택적 파일 (로컬 개발 시):**
5. `docker-compose.override.yml` 파일 생성 (로컬 개발 환경 오버라이드용)
6. `be/livekit.yaml` 파일 생성 (LiveKit 독립 실행 시)
7. `be/docker-compose.yml` 파일 생성 (Backend 독립 실행 시)

**주의사항:**
- 모든 환경 변수 파일은 gitignore되어 있으므로 수동으로 생성해야 함
- 실제 값은 프로젝트 관리자에게 문의
- 선택적 파일들은 필요에 따라 생성 (없어도 정상 동작)

### 4. Docker Hub 이미지 푸시

```bash
# Docker Hub에 로그인
docker login

# 이미지 푸시
docker push ${DOCKER_HUB_ID}/csai-be:latest
docker push ${DOCKER_HUB_ID}/csai-fe:latest
docker push ${DOCKER_HUB_ID}/csai-ai:latest
```

### 5. 운영 환경 배포 시 주의사항

**Nginx 리버스 프록시:**
- 운영 환경에서는 별도의 Nginx 서버가 80/443 포트로 리버스 프록시 역할
- 각 서비스는 내부 포트로만 접근 가능

**세션 관리:**
- Redis를 통한 세션 저장 (Spring Session)
- 세션 타임아웃 설정 확인 필요

**보안 설정:**
- `application.yml` 파일은 절대 Git에 커밋하지 않음
- 환경 변수는 안전한 방식으로 관리 (예: AWS Secrets Manager, HashiCorp Vault)
- OAuth2 리다이렉트 URI는 실제 도메인에 맞게 설정

**포트 제약:**
- LiveKit 포트는 8000~8999 범위로 설정 (교육기관 네트워크 제약)
- 다른 포트 사용 시 방화벽 규칙 확인 필요

### 6. GPU가 없는 환경에서 AI 서버 실행 (ngrok 사용)

**상황:**
- GPU가 없는 노트북이나 로컬 환경에서 AI 서버(FastAPI)를 실행해야 하는 경우
- AI 서버를 외부에서 접근 가능하도록 터널링이 필요한 경우

**해결 방법:**
ngrok을 사용하여 로컬 AI 서버를 외부에 노출

#### ngrok 설치 및 설정

**외부 호스팅 서비스: ngrok**

**이용 방법:**

1. **회원 가입 및 ngrok 설치**
   ```bash
   # ngrok 다운로드 및 설치
   # Windows: https://ngrok.com/download
   # macOS: brew install ngrok
   # Linux: https://ngrok.com/download
   ```

2. **토큰 등록**
   ```bash
   # ngrok 회원 가입 후 발급받은 인증 토큰 등록
   ngrok config add-authtoken '본인 토큰'
   ```

3. **AI 서버 로컬 실행**
   ```bash
   # AI 서버 디렉토리로 이동
   cd ai/fastapi_gpu  # 또는 ai/fastapi_cpu

   # 가상 환경 활성화 (필요한 경우)
   source venv/bin/activate  # Linux/macOS
   # 또는
   venv\Scripts\activate  # Windows

   # 환경 변수 설정
   export OPENAI_API_KEY=your_openai_api_key
   export GMS_BASE_URL=https://your-backend-url.com
   export INTERNAL_TOKEN=your_internal_token

   # FastAPI 서버 실행 (기본 포트 8000)
   uvicorn main:app --host 0.0.0.0 --port 8000
   ```

4. **ngrok 실행**
   ```bash
   # 새 터미널에서 ngrok 실행 (AI 서버가 실행 중인 포트 번호 사용)
   ngrok http 8000

   # 출력 예시:
   # Forwarding  https://xxxx-xxx-xxx-xxx.ngrok-free.app -> http://localhost:8000
   ```

**중요:** ngrok이 생성한 HTTPS URL을 복사 (예: `https://xxxx-xxx-xxx-xxx.ngrok-free.app`)

#### Backend 환경 변수 설정

Backend 서버의 `application.yml` 또는 환경 변수에서 AI 서버 URL을 ngrok URL로 설정:

```yaml
ai:
  server:
    base-url: https://xxxx-xxx-xxx-xxx.ngrok-free.app  # ngrok URL
    internal-token: your_internal_token
```

또는 Docker Compose를 사용하는 경우 `.env` 파일 수정:

```env
AI_SERVER_BASE_URL=https://xxxx-xxx-xxx-xxx.ngrok-free.app
```

#### Frontend 환경 변수 설정

Frontend 빌드 시 AI 서버 URL을 ngrok URL로 설정:

```bash
cd fe

# 빌드 시 ngrok URL 사용
VITE_API_BASE_URL=https://your-backend-url.com \
VITE_WS_URL=wss://your-backend-url.com \
VITE_AI_API_URL=https://xxxx-xxx-xxx-xxx.ngrok-free.app \
npm run build
```

또는 개발 모드에서 `fe/src/config/index.ts` 또는 환경 변수 파일 수정:

```typescript
// fe/src/config/index.ts 또는 .env 파일
VITE_AI_API_URL=https://xxxx-xxx-xxx-xxx.ngrok-free.app
```

#### 주의사항

1. **ngrok 무료 계정 제한:**
   - 연결 시간 제한 (8시간)
   - URL이 재시작 시마다 변경됨
   - 월 트래픽 제한

2. **ngrok URL 변경 시:**
   - Backend `application.yml` 또는 `.env` 파일의 `AI_SERVER_BASE_URL` 업데이트 필요
   - Frontend 빌드 시 `VITE_AI_API_URL` 업데이트 필요
   - Backend 서버 재시작 필요

3. **보안:**
   - ngrok 무료 계정은 기본적으로 ngrok 경고 페이지가 표시됨
   - 프로덕션 환경에서는 ngrok 유료 계정 또는 다른 터널링 솔루션 사용 권장

4. **ngrok 헤더 설정:**
   - ngrok은 기본적으로 `ngrok-skip-browser-warning` 헤더를 요구할 수 있음
   - 필요 시 Backend에서 해당 헤더를 처리하도록 설정

#### 대안: ngrok 유료 계정 또는 다른 터널링 솔루션

- **ngrok 유료 계정:** 고정 도메인, 더 긴 연결 시간
- **Cloudflare Tunnel:** 무료, 더 안정적
- **localtunnel:** 무료 오픈소스 대안
- **serveo:** SSH 기반 터널링
