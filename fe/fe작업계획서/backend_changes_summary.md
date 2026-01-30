# Backend Changes Summary (`be` folder)

이 문서는 **Frontend 개발자**가 **GitLab**에 올리거나 **Backend 개발자**에게 공유해야 할 `be` 폴더 내의 필수 변경사항을 정리한 것입니다.

## 1. 개요 (Summary)
로컬 환경에서 프론트엔드와 백엔드를 연동하기 위해 **설정 파일**과 **보안 설정**을 수정했습니다.
대부분 로컬 실행을 위한 설정이므로, 실제 서버(배포 환경)에 반영할 때는 신중해야 할 수 있습니다.

## 2. 변경된 파일 목록 (Files to Commit)

### 1) [`src/main/resources/application.yml`](file:///c:/Users/SSAFY/Desktop/copy260128/be/src/main/resources/application.yml)
- **변경 내용**:
    - **DB 연결 설정 추가**: `spring.datasource` (MySQL), `spring.data.redis` (Redis) 정보가 비어있었는데 새로 추가함.
    - **로그 설정 추가**: 디버깅을 위해 `logging.level`을 `DEBUG`로 설정.
- **주의사항**:
    - `d.d.l-auto: update`로 설정되어 있어 테이블이 자동 생성됩니다.
    - 비밀번호(`1234`) 등 로컬 설정이 포함되어 있습니다. (보안 주의)

### 2) [`src/main/java/com/ssafy/a405/backend/config/SecurityConfig.java`](file:///c:/Users/SSAFY/Desktop/copy260128/be/src/main/java/com/ssafy/a405/backend/config/SecurityConfig.java)
- **변경 내용**:
    - **CORS 설정 수정**: `allowedOrigins`에 프론트엔드 URL 추가.
    - `http://localhost:5173` (Vite 기본 포트)
    - `http://localhost:5174` (현재 사용 중인 포트)
- **이유**: 이 설정이 없으면 프론트엔드에서 API 요청 시 `CORS Error`가 발생하여 통신이 불가능합니다.
- **GitLab 반영 여부**: **필수 (Must Commit)**

---

## 3. 원복된 파일 (변경 없음)
- [`src/main/java/com/ssafy/a405/backend/dto/response/auth/AuthLoginResponse.java`](file:///c:/Users/SSAFY/Desktop/copy260128/be/src/main/java/com/ssafy/a405/backend/dto/response/auth/AuthLoginResponse.java)
    - **설명**: 잠시 `userId`를 `id`로 바꾸었다가, 백엔드 표준을 지키기 위해 다시 `userId`로 **원상복구**했습니다. 따라서 **커밋할 필요가 없거나(변경없음), 변경된 상태라면 revert(되돌리기)** 하시면 됩니다.

---

## 4. 커밋 메시지 예시 (Commit Message Suggestion)
```text
feat(be): configure local dev environment and CORS

- Add application.yml for local MySQL/Redis connection
- Update SecurityConfig to allow CORS for localhost:5173, 5174
```
