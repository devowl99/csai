# 프론트엔드 작업 계획서 (통합본)

> **목적**: 백엔드 API 연동 및 프론트엔드 고도화 작업 계획  
> **상태**: 🚀 **프론트엔드 개발 완료** (백엔드 연동 대기 중)  
> **작성일**: 2026-01-28 (최종 정리)

---

## 🏆 완료된 작업 (Frontend Ready)
프론트엔드 폴더(`fe`) 내에서 진행 가능한 모든 개발, 테스트, 환경 설정이 완료되었습니다.

### 1. 핵심 기능 구현 (Phase 1 ~ 3)
- **기반 설정**: 환경 변수, Axis 클라이언트, Tailwind CSS
- **인증 시스템**: 로그인/회원가입 UI, JWT/Session 관리 (`AuthContext`)
- **그룹 기능**: 목록/상세 조회, 생성, 참여 로직 (Mock 데이터 활용)
- **화상 면접**: WebRTC 구조 구현 (Mock Signaling)

### 2. UX/UI 고도화 (Phase 5)
- **반응형 디자인**: 모바일/태블릿 대응 (Drawer 메뉴, Grid 시스템)
- **사용자 경험**: `sonner` Toast 알림, 스켈레톤 UI, 로딩 스피너
- **에러 처리**: `GlobalErrorFallback` 및 Error Boundary 적용

### 3. 최적화 및 품질 관리 (Phase 7)
- **성능**: Code Splitting (`React.lazy`), 이미지 최적화, 렌더링 최적화
- **코드 품질**: ESLint 경고 해결, Strict Mode 준수, JSDoc 문서화
- **테스트**:
    - **Unit Test**: 유틸리티, 컴포넌트, 커스텀 훅 (`useAuth`, `useGroups`)
    - **Integration Test**: 로그인 -> 로비 -> 그룹 상세 시나리오
    - **결과**: 총 16개 테스트 케이스 **All Pass** ✅

### 4. 개발 및 배포 환경 (Phase 8 ~ 9)
- **개발 환경**: `vite.config.ts` Proxy 설정 (CORS 해결 및 백엔드 연동 준비)
- **배포 준비**:
    - **Docker**: Multi-stage 빌드용 `Dockerfile` 작성
    - **Nginx**: SPA 라우팅 지원 `nginx.conf` 작성
    - **Build**: 프로덕션 빌드 검증 완료 (`npm run build`)

---

## ⏳ 대기 중인 작업 (Requires Backend)
백엔드 서버가 준비되면 진행해야 할 연동 및 추가 기능입니다.

### 1. API 연동 및 검증 (Phase 4)
- [ ] 백엔드 서버 실행 확인 (`localhost:8080`)
- [ ] 실제 로그인/회원가입 API 연동 테스트
- [ ] 그룹 생성/조회 실제 데이터 연동 확인

### 2. 미개발 기능 (Phase 6 - 백엔드 의존)
- [ ] **AI 피드백**: 면접 분석 결과 데이터 연동 및 차트 시각화
- [ ] **리포트 시스템**: 과거 면접 기록 조회 API 연동 및 상세 페이지

---

## 📅 전체 타임라인 (종료)

| 주차 | 작업 | 상태 | 비고 |
|------|------|------|------|
| **1~3주차** | 핵심 기능 (인증, 그룹, 면접) | ✅ 완료 | Mock 활용 |
| **4주차** | WebRTC 구조 및 기능 | ✅ 완료 | Mock Signaling |
| **5주차** | UX/UI 개선 및 반응형 | ✅ 완료 | - |
| **6주차** | 최적화, 테스트, 배포 환경 | ✅ 완료 | Docker/Proxy |
| **Future** | 백엔드 연동 및 AI 피드백 | ⏳ 대기 | 백엔드 필요 |

---

## 📂 파일 구조 참고
- `fe/Dockerfile`: 배포용 이미지 빌드 설정
- `fe/nginx.conf`: 배포용 웹 서버 설정
- `fe/src/test`: 작성된 테스트 코드 (단위/통합)
- `fe/vite.config.ts`: 프록시 설정 포함

---

## 🚨 Mocking 전략 (현재 상태)
백엔드 API가 연결되지 않은 상태에서도 앱이 동작하도록 설계되었습니다.
- **Service Layer**: `src/services/` 내부에서 실제 API 호출 전 Mock 데이터를 반환하거나 가짜 응답을 처리합니다.
- **연동 시**: `src/services/` 내부 코드의 주석을 해제하거나 `mock` 로직을 제거하면 됩니다.
