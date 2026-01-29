# Backend 연동 가이드

> Frontend-Backend API 연동을 위한 종합 가이드

---

## 1. 사전 준비

### Backend 서버 실행
```bash
# Backend 폴더로 이동
cd ../be

# Spring Boot 서버 실행 (포트: 8080)
./gradlew bootRun

# 또는
java -jar build/libs/backend-0.0.1-SNAPSHOT.jar
```

**확인**: http://localhost:8080 접속 시 응답 확인

---

### AI 서버 실행 (선택)
```bash
# AI 폴더로 이동
cd ../ai/speech_to_text

# FastAPI 서버 실행 (포트: 8000)
python main.py
```

**확인**: http://localhost:8000/docs (Swagger UI)

---

## 2. Frontend 환경 설정

### `.env.local` 파일 수정

```bash
# Backend 연동 모드로 전환
VITE_USE_MOCK_DATA=false

# API 서버 URL
VITE_API_BASE_URL=http://localhost:8080
VITE_WS_URL=ws://localhost:8080

# AI 서버 URL (선택)
VITE_AI_API_URL=http://localhost:8000

# 기능 플래그
VITE_ENABLE_AI_FEEDBACK=true
VITE_ENABLE_VIDEO_RECORDING=true
```

---

## 3. CORS 설정 확인

Backend의 `SecurityConfig.java`에 CORS 설정 필요:

```java
@Bean
public CorsConfigurationSource corsConfigurationSource() {
    CorsConfiguration configuration = new CorsConfiguration();
    configuration.addAllowedOrigin("http://localhost:5173"); // Vite dev server
    configuration.addAllowedMethod("*");
    configuration.addAllowedHeader("*");
    configuration.setAllowCredentials(true);
    
    UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
    source.registerCorsConfiguration("/**", configuration);
    return source;
}
```

---

## 4. Mock 모드 vs 실제 API 모드

### Mock 모드 (`VITE_USE_MOCK_DATA=true`)
- Frontend만으로 동작 가능
- 빠른 UI 개발 및 테스트
- Backend 없이 실행 가능

### 실제 API 모드 (`VITE_USE_MOCK_DATA=false`)
- Backend 서버 필요
- 실제 데이터 저장/조회
- 세션 기반 인증 동작

---

## 5. 연동 테스트 체크리스트

### ✅ 인증 기능
- [ ] 회원가입 (`POST /api/auth/signup`)
- [ ] 로그인 (`POST /api/auth/login`)
  - Cookie에 `JSESSIONID` 설정 확인
- [ ] 로그아웃 (`POST /api/auth/logout`)
- [ ] 현재 사용자 조회 (`GET /api/auth/me`)

### ✅ 그룹 기능
- [ ] 그룹 목록 조회 (`GET /api/groups`)
- [ ] 그룹 생성 (`POST /api/groups`)
- [ ] 그룹 상세 조회 (`GET /api/groups/{id}`)
- [ ] 그룹 참여 (`POST /api/groups/{id}/join`)
- [ ] 그룹 나가기 (`DELETE /api/groups/{id}/leave`)

### ✅ 면접 기능
- [ ] 면접 세션 생성
- [ ] WebRTC 시그널링 (WebSocket)
- [ ] STT 연동

### ✅ AI 기능 (선택)
- [ ] AI 피드백 생성
- [ ] 질문 자동 생성

---

## 6. 문제 해결 가이드

### ❌ CORS 에러
```
Access to fetch at 'http://localhost:8080/api/auth/login' from origin 'http://localhost:5173' 
has been blocked by CORS policy
```

**해결책**: Backend의 CORS 설정 확인 (위 3번 참조)

---

### ❌ 401 Unauthorized
```json
{
  "success": false,
  "message": "인증이 필요합니다."
}
```

**원인**: 세션 쿠키가 전달되지 않음  
**해결책**: 
1. `withCredentials: true` 설정 확인 (`lib/api.ts`)
2. Backend에서 `allowCredentials(true)` 확인
3. 브라우저 쿠키 확인 (F12 > Application > Cookies)

---

### ❌ Network Error
```
Network Error
```

**원인**: Backend 서버가 실행되지 않음  
**해결책**: Backend 서버 실행 확인 (`http://localhost:8080`)

---

### ❌ 500 Internal Server Error
```json
{
  "success": false,
  "message": "서버 오류가 발생했습니다."
}
```

**원인**: Backend 서버 에러  
**해결책**: Backend 로그 확인

---

## 7. 개발 워크플로우

### Stage 1: Mock 모드로 UI 개발
```bash
# .env.local
VITE_USE_MOCK_DATA=true
```
- Backend 없이 Frontend 개발
- UI/UX 빠르게 테스트

### Stage 2: Backend 연동
```bash
# .env.local
VITE_USE_MOCK_DATA=false
```
- Backend 서버 실행
- 실제 API 호출 테스트
- 에러 처리 확인

### Stage 3: 통합 테스트
- E2E 테스트 실행
- 전체 플로우 검증
- 성능 테스트

---

## 8. API 테스트 도구

### Postman/Insomnia
API_SPEC.md의 요청을 복사하여 테스트

### Browser DevTools
1. F12 > Network 탭
2. API 호출 확인
3. Request/Response 검증

### cURL
```bash
# 로그인 테스트
curl -X POST http://localhost:8080/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "password123"
  }'
```

---

## 9. 배포 시 주의사항

### 환경 변수
프로덕션 환경에서는 `.env.production` 사용:
```bash
VITE_USE_MOCK_DATA=false
VITE_API_BASE_URL=https://api.yourdomain.com
VITE_WS_URL=wss://api.yourdomain.com
```

### CORS 설정
프로덕션 도메인을 Backend CORS 허용 목록에 추가

---

## 10. 문의 및 지원

- Backend API 스펙: `API_SPEC.md` 참조
- Frontend 구조: `ARCHITECTURE.md` 참조
-Issue 발생 시: 팀 채널에 문의
