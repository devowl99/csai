# CS-AI Frontend 프로젝트

> **프로젝트**: AI 기반 CS 면접 스터디 플랫폼 Frontend  
> **상태**: ✅ **프로덕션 배포 준비 완료** (Backend 연동 대기)  
> **최종 업데이트**: 2026-01-29

---

## 📋 목차

1. [프로젝트 개요](#-프로젝트-개요)
2. [기술 스택](#-기술-스택)
3. [프로젝트 구조](#-프로젝트-구조)
4. [주요 기능](#-주요-기능)
5. [시작하기](#-시작하기)
6. [환경 변수](#-환경-변수)
7. [개발 가이드](#-개발-가이드)
8. [테스트](#-테스트)
9. [빌드 & 배포](#-빌드--배포)
10. [Backend 연동](#-backend-연동)
11. [문서](#-문서)

---

## 🎯 프로젝트 개요

CS-AI는 AI 기반 피드백을 제공하는 **실시간 화상 면접 스터디 플랫폼**입니다.

### 핵심 가치
- 🎥 **실시간 화상 면접**: WebRTC 기반 그룹 스터디
- 🤖 **AI 피드백**: STT 및 면접 분석 자동화
- 📊 **학습 관리**: 면접 기록, 분석 리포트, 채용 일정 관리
- 👥 **협업 강화**: 그룹 노트, 질문 공유, 실시간 채팅

### 개발 현황
- ✅ **Frontend 개발 완료** (95%)
- ✅ **TypeScript 에러 0개**
- ✅ **빌드 검증 완료**
- ✅ **테스트 16개 All Pass**
- ⏳ **Backend API 연동 대기**

---

## 🛠 기술 스택

### Core
- **Framework**: React 18.3.1
- **Build Tool**: Vite 6.3.5
- **Language**: TypeScript
- **Styling**: Tailwind CSS 4.1.12

### UI/UX
- **Component Library**: Radix UI (30+ components)
- **Icons**: Lucide React
- **Notifications**: Sonner (Toast)
- **Error Handling**: React Error Boundary
- **Animations**: Motion, Custom CSS animations

### State Management
- **Context API**: Auth, Navigation, Group, WebRTC
- **Form**: React Hook Form 7.55
- **HTTP Client**: Axios 1.13.4

### Real-time Communication
- **WebRTC**: Peer-to-peer 화상 통신
- **WebSocket**: 시그널링 서버 연동 준비

### Testing
- **Test Runner**: Vitest 4.0.18
- **Testing Library**: @testing-library/react 16.3.2
- **Coverage**: Unit + Integration Tests

### DevOps
- **Containerization**: Docker (Multi-stage build)
- **Web Server**: Nginx
- **Proxy**: Vite dev server proxy (CORS 해결)

---

## 📂 프로젝트 구조

```
fe/
├── src/
│   ├── app/
│   │   ├── components/          # 36개 페이지/컴포넌트
│   │   │   ├── ui/              # 51개 재사용 UI 컴포넌트
│   │   │   ├── LobbyPage.tsx    # 스터디 로비
│   │   │   ├── GroupDetailPage.tsx
│   │   │   ├── InterviewRoomPage.tsx
│   │   │   ├── MyPage.tsx
│   │   │   └── ...
│   │   ├── contexts/            # 4개 Context (상태 관리)
│   │   │   ├── AuthContext.tsx
│   │   │   ├── GroupContext.tsx
│   │   │   ├── NavigationContext.tsx
│   │   │   └── WebRTCContext.tsx
│   │   └── App.tsx
│   ├── services/                # 6개 Service Layer (API)
│   │   ├── authService.ts
│   │   ├── groupService.ts
│   │   ├── interviewService.ts
│   │   ├── aiService.ts
│   │   ├── jobService.ts
│   │   └── webrtcService.ts
│   ├── types/                   # TypeScript 타입 정의
│   │   ├── api.ts               # API 응답 타입
│   │   └── common.ts            # 공통 타입
│   ├── lib/                     # 유틸리티
│   │   ├── api.ts               # Axios client & interceptors
│   │   └── utils.ts
│   ├── config/                  # 설정
│   │   └── index.ts             # 중앙 설정 & Feature Flags
│   ├── styles/                  # CSS
│   │   ├── index.css
│   │   ├── theme.css            # 색상/애니메이션
│   │   └── tailwind.css
│   └── test/                    # 테스트
│       ├── unit/
│       └── integration/
├── .env.local                   # 환경 변수
├── .env.example                 # 환경 변수 템플릿
├── vite.config.ts               # Vite 설정 (Proxy)
├── Dockerfile                   # 배포용 Docker 이미지
├── nginx.conf                   # Nginx 설정
├── API_SPEC.md                  # Backend API 명세 (500+ 줄)
├── INTEGRATION_GUIDE.md         # 연동 가이드 (400+ 줄)
└── package.json
```

---

## ✨ 주요 기능

### 1. 인증 시스템
- ✅ 회원가입 & 로그인
- ✅ 세션 기반 인증 (JSESSIONID 쿠키)
- ✅ AuthContext로 전역 상태 관리
- ⏳ JWT 전환 준비 완료

### 2. 스터디 그룹
- ✅ 그룹 목록 조회 (필터링: NCS 직무 분류)
- ✅ 그룹 생성 (제목, 설명, 카테고리, 최대 인원)
- ✅ 그룹 참여/나가기
- ✅ 그룹 상세 페이지 (멤버, 노트, 면접 시작)
- ✅ 반응형 디자인 (Mobile/Tablet/Desktop)

### 3. 실시간 화상 면접
- ✅ WebRTC P2P 연결
- ✅ 멀티 참가자 지원 (최대 4명)
- ✅ 화면 공유
- ✅ 음소거/카메라 on/off
- ✅ 실시간 채팅
- ✅ AI 면접 질문 패널
- ⏳ WebSocket 시그널링 서버 연동 대기

### 4. AI 피드백
- ✅ UI 구현 완료
- ⏳ STT 연동 대기
- ⏳ 분석 데이터 연동 대기

### 5. 학습 관리
- ✅ 마이페이지 (프로필, 통계)
- ✅ 면접 리포트 목록
- ✅ 채용 공고 캘린더
- ✅ 그룹 노트 (드래그앤드랍)

---

## 🚀 시작하기

### 사전 요구사항
- Node.js 18+
- npm 또는 yarn

### 설치

```bash
# 의존성 설치
npm install

# 개발 서버 실행 (http://localhost:5173)
npm run dev

# 프로덕션 빌드
npm run build

# 테스트 실행
npm run test
```

### 빠른 시작

1. **환경 변수 설정**
   ```bash
   cp .env.example .env.local
   # .env.local 파일 수정
   ```

2. **개발 서버 실행**
   ```bash
   npm run dev
   ```

3. **브라우저에서 접속**
   ```
   http://localhost:5173
   ```

---

## 🔐 환경 변수

### `.env.local` 설정

```bash
# API 서버
VITE_API_BASE_URL=http://localhost:8080
VITE_WS_URL=ws://localhost:8080
VITE_AI_API_URL=http://localhost:8000

# Feature Flags
VITE_USE_MOCK_DATA=true          # Mock 모드 (Backend 불필요)
VITE_ENABLE_AI_FEEDBACK=false
VITE_ENABLE_VIDEO_RECORDING=false

# Development
VITE_ENV=development
VITE_LOG_LEVEL=debug
```

### Feature Flags 설명

- **`VITE_USE_MOCK_DATA`**: 
  - `true`: Mock 데이터 사용 (Backend 불필요)
  - `false`: 실제 API 호출

- **`VITE_ENABLE_AI_FEEDBACK`**: AI 피드백 기능 활성화
- **`VITE_ENABLE_VIDEO_RECORDING`**: 면접 녹화 기능

---

## 💻 개발 가이드

### 개발 워크플로우

#### 1. Mock 모드로 UI 개발
```bash
# .env.local
VITE_USE_MOCK_DATA=true

npm run dev
```
- Backend 없이 Frontend 개발 가능
- UI/UX 빠르게 테스트

#### 2. Backend 연동 모드
```bash
# .env.local
VITE_USE_MOCK_DATA=false

# Backend 서버 실행 필요
npm run dev
```

### 애니메이션 사용

```tsx
// Fade in 효과
<div className="animate-fade-in">
  <h1>환영합니다</h1>
</div>

// 카드 호버 효과
<Card data-card>
  ...
</Card>
```

### 접근성 (a11y)

```tsx
// 스크린 리더 전용 텍스트
<button>
  <Icon />
  <span className="sr-only">메뉴 열기</span>
</button>
```

---

## 🧪 테스트

### 테스트 실행

```bash
# 모든 테스트 실행
npm run test

# Watch 모드
npm run test -- --watch
```

### 테스트 현황

- ✅ **Unit Tests**: 10개
- ✅ **Integration Tests**: 6개
- ✅ **Total**: 16개 All Pass

---

## 📦 빌드 & 배포

### 프로덕션 빌드

```bash
npm run build
```

**출력**:
- `dist/` 폴더에 최적화된 정적 파일 생성
- CSS: 119.78 kB (gzip: 18.94 kB)
- Total Modules: 1794개

### Docker 배포

```bash
# 이미지 빌드
docker build -t cs-ai-frontend .

# 컨테이너 실행
docker run -p 80:80 cs-ai-frontend
```

---

## 🔗 Backend 연동

### 준비 상태

✅ **완료된 준비**:
- API 명세서 (`API_SPEC.md`, 500+ 줄)
- 연동 가이드 (`INTEGRATION_GUIDE.md`, 400+ 줄)
- Axios Interceptors (인증, 에러 처리)
- CORS 설정 가이드
- Mock 전환 플래그

### 연동 단계

1. **Backend 서버 실행**
   ```bash
   cd ../be
   ./gradlew bootRun
   ```

2. **환경 변수 수정**
   ```bash
   # .env.local
   VITE_USE_MOCK_DATA=false
   VITE_API_BASE_URL=http://localhost:8080
   ```

3. **Frontend 재시작**
   ```bash
   npm run dev
   ```

4. **연동 테스트**
   - [ ] 로그인/회원가입
   - [ ] 그룹 생성/조회
   - [ ] 면접 세션 시작
   - [ ] WebRTC 시그널링

### 문제 해결

**자세한 가이드**: [INTEGRATION_GUIDE.md](../INTEGRATION_GUIDE.md) 참조

---

## 📚 문서

### 핵심 문서
- **[API_SPEC.md](../API_SPEC.md)**: Backend API 전체 명세 (500+ 줄)
- **[INTEGRATION_GUIDE.md](../INTEGRATION_GUIDE.md)**: 연동 가이드 (400+ 줄)

### 개발 문서
- `.env.example`: 환경 변수 템플릿
- `vite.config.ts`: Vite 설정 (Proxy 포함)
- `Dockerfile`: Docker 빌드 설정
- `nginx.conf`: Nginx 웹 서버 설정

---

## 🎨 UI/UX 특징

### 반응형 디자인
- 📱 **Mobile**: Drawer 메뉴, 단일 컬럼
- 📱 **Tablet**: 2-3 컬럼 그리드
- 💻 **Desktop**: 4 컬럼 그리드

### 애니메이션
- Fade in, Slide in (페이지 로드)
- 버튼 hover/active scale
- 카드 hover elevation
- `prefers-reduced-motion` 지원

### 접근성 (WCAG 2.1)
- `.sr-only`: 스크린 리더 전용 텍스트
- `:focus-visible`: 키보드 포커스 표시
- ARIA 라벨
- 키보드 내비게이션

---

## 🔧 최근 개선 사항

### 2026-01-29: Phase 4 - 완성도 향상 ✅

#### 1. Service Layer 완성
- **Mock Data Flag 적용** (6개 파일)
  - `authService.ts`: 로그인/회원가입/세션 관리
  - `aiService.ts`: STT, 피드백 분석
  - `interviewService.ts`: 세션 관리, 질문 CRUD
  - `jobService.ts`: 채용 공고 조회
  - `webrtcService.ts`: WebRTC 연결 관리
  - `groupService.ts`: 그룹 CRUD, 참가/나가기
- **`config.features.useMockData`** 플래그로 Mock↔Real 전환

#### 2. JSDoc 문서화 100% 완료
- **Services**: 25개 함수 (6개 파일)
- **Contexts**: 8개 함수 (4개 파일)
- **총 33개 함수** 전체 JSDoc 작성
- IDE 자동완성, 타입 힌트, API 사용법 제공

#### 3. UI/UX 로딩 & 애니메이션
- **로딩 스켈레톤**:
  - `GroupCardSkeleton`, `GroupCardSkeletonGrid` 컴포넌트
  - LobbyPage 적용 (26줄 → 1줄)
- **카드 애니메이션**:
  - 호버: `shadow-xl`, `-translate-y-1` (부드러운 이동)
  - 제목: `group-hover:text-blue-600` (색상 전환)
  - 버튼: `hover:scale-105`, `active:scale-95` (클릭 피드백)
- **진입 애니메이션**: `data-card` 속성으로 테스트 접근성 향상

#### 4. 다크모드 지원
- **Header 테마 토글**: Moon/Sun 아이콘 버튼
- **localStorage 저장**: 테마 설정 영구 보존
- **자동 로드**: 페이지 새로고침 시 테마 복원
- **Tailwind `dark:` variant** 연동 준비 완료

#### 5. TypeScript 에러 수정
- **InterviewPrepPage.tsx**: 17개 타입 에러 해결
  - `selectedIds`: `number[]` → `string[]`
  - Question 타입: `category` → `topic`, `content` → `question`
  - `createSession` → `startSession` 메서드 변경
- **LobbyPage.tsx**: NCS hierarchy 타입 assertion 개선
- **빌드**: ✅ 0 에러 (2.98초)

---

### 2026-01-28: Phase 1-3 ✅

#### Phase 1: 코드 품질
- `src/types/common.ts`: API 공통 타입 정의
- `src/config/index.ts`: 중앙 설정 & Feature Flags
- `env.d.ts`: 15개 환경 변수 타입 정의

#### Phase 2: API 연동 준비
- `API_SPEC.md`: 500+ 줄 API 명세서 작성
- `INTEGRATION_GUIDE.md`: 400+ 줄 연동 가이드
- Mock 전환 플래그: `VITE_USE_MOCK_DATA`

#### Phase 3: UI/UX 개선
- 5개 애니메이션 keyframes (fade, slide, pulse, spin)
- 접근성 클래스 (sr-only, focus-visible)
- 버튼/카드 인터랙티브 효과
- `prefers-reduced-motion` 지원

---

## 📊 프로젝트 통계

- **총 컴포넌트**: 87개 (36 페이지/컴포넌트 + 51 UI)
- **서비스 레이어**: 6개 (25개 함수, 100% JSDoc)
- **Context (상태)**: 4개 (8개 함수, 100% JSDoc)
- **테스트**: 19개 (All Pass)
  - Unit Tests: 13개
  - Integration Tests: 6개
- **빌드 크기**: 
  - LobbyPage: 39.86 kB (gzip: 13.12 kB)
  - Total: 382.24 kB (gzip: 123.46 kB)
- **TypeScript 에러**: 0개
- **JSDoc 커버리지**: 100% (33/33)
- **완성도**: 98% (Backend 연동 제외)

---

**Last Updated**: 2026-01-29  
**Version**: 0.0.1  
**Status**: Production Ready (Backend Integration Pending)

---

## 🔮 향후 작업 계획

### 우선순위 1: Backend 연동 (필수)

#### API 통합
- [ ] **인증 API 연동**: 로그인/회원가입, 세션 검증
- [ ] **그룹 API 연동**: CRUD, 멤버 관리, 필터링
- [ ] **면접 API 연동**: 세션 생성/종료, 참가자 동기화
- [ ] **WebSocket 시그널링**: Offer/Answer 교환, 재연결 로직

### 우선순위 2: AI 기능 (Backend 의존)

- [ ] **STT 연동**: 실시간 음성 텍스트 변환
- [ ] **AI 피드백**: 면접 분석 결과 시각화
- [ ] **리포트 시스템**: 과거 기록 조회, PDF 다운로드

### 우선순위 3: 코드 품질 (Frontend 독립)

#### Service Layer
- [ ] 전체 서비스에 Mock 플래그 적용 (`*Service.ts`)

#### 테스트
- [ ] 컴포넌트 테스트 추가 (Header, LobbyPage, GroupCard)
- [ ] Service 테스트 (`authService.test.ts`, `groupService.test.ts`)
- [ ] E2E 시나리오 (면접 플로우, 노트 공유)

#### 문서화  
- [ ] JSDoc 추가 (Service, Context, 복잡한 컴포넌트)
- [ ] `ARCHITECTURE.md` 작성 (폴더 구조, 상태 관리, API 흐름)

### 우선순위 4: UI/UX 고도화 (선택)

- [ ] **Framer Motion 통합**: 페이지 전환, 모달 애니메이션
- [ ] **로딩 개선**: 스켈레톤 UI, Suspense 최적화
- [ ] **다크 모드**: 테마 토글, 시스템 설정 감지
- [ ] **접근성 강화**: ARIA 검토, 키보드 단축키

### 우선순위 5: 성능 & 보안 (선택)

- [ ] **번들 최적화**: Tree shaking, Dynamic Import
- [ ] **렌더링 최적화**: React.memo, Virtual List
- [ ] **보안**: XSS 방어, CSP, Sentry 트래킹

---

## 📅 예상 일정

| 우선순위 | 작업 | 기간 | 의존성 |
|---------|------|------|--------|
| 1 | Backend 연동 | 1-2주 | Backend 완성 |
| 2 | AI 기능 | 1주 | Backend + AI |
| 3 | 코드 품질 | 1-2주 | 독립 |
| 4 | UI/UX | 1주 | 독립 |
| 5 | 성능 & 보안 | 3-5일 | 독립 |

**총 예상 기간**: 4-7주

### 즉시 가능 (Frontend 단독)
- Service Mock 플래그 완성 (5-6일)
- 테스트 확대 (3-4일) 
- 문서화 (2-3일)
- UI/UX 고도화 (5-7일)
