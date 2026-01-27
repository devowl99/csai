# CS-AI Frontend

> **AI 기반 CS 면접 스터디 플랫폼 - 프론트엔드**

CS-AI는 개발자 취업 준비생들이 함께 모여 온라인으로 모의 CS 면접을 진행할 수 있는 스터디 플랫폼입니다. 이 프로젝트는 Figma Make를 통해 생성된 프론트엔드 코드베이스입니다.

---

## 📋 목차

- [프로젝트 개요](#-프로젝트-개요)
- [기술 스택](#-기술-스택)
- [시작하기](#-시작하기)
- [프로젝트 구조](#-프로젝트-구조)
- [주요 기능](#-주요-기능)
- [백엔드 API 요구사항](#-백엔드-api-요구사항)
- [환경 변수](#-환경-변수)
- [개발 가이드](#-개발-가이드)

---

## 🎯 프로젝트 개요

**CS-AI**는 다음과 같은 핵심 기능을 제공합니다:

- 📚 **스터디 그룹 관리**: 기술 스택별 면접 스터디 그룹 생성 및 참여
- 🎥 **화상 면접 연습**: 실시간 화상 면접 세션 진행
- 🤖 **AI 피드백**: 면접 답변에 대한 AI 기반 피드백 제공
- 📊 **면접 리포트**: 면접 성과 분석 및 개선점 제시
- 📅 **채용 캘린더**: 주요 기업 채용 일정 관리
- 💬 **실시간 채팅**: 면접 중 텍스트 채팅 지원

---

## 🛠 기술 스택

### Core
- **React 18.3.1** - UI 라이브러리
- **TypeScript** - 타입 안전성
- **Vite 6.3.5** - 빌드 도구 및 개발 서버

### Styling
- **Tailwind CSS 4.1.12** - 유틸리티 CSS 프레임워크
- **Emotion** - CSS-in-JS (Material-UI 의존성)

### UI Components
- **Material-UI (MUI) 7.3.5** - Material Design 컴포넌트
- **Radix UI** - 접근성 높은 헤드리스 UI 컴포넌트
- **Lucide React** - 아이콘 라이브러리
- **shadcn/ui** - Radix UI 기반 커스텀 컴포넌트

### 주요 라이브러리
- **Motion (Framer Motion) 12.23.24** - 애니메이션
- **React Hook Form 7.55.0** - 폼 관리
- **date-fns 3.6.0** - 날짜 포맷팅
- **next-themes 0.4.6** - 다크모드 지원
- **recharts 2.15.2** - 차트 라이브러리
- **react-dnd** - 드래그 앤 드롭

### 상태 관리
- **React Context API** - 글로벌 상태 관리
  - `NavigationContext` - 페이지 라우팅
  - `GroupContext` - 스터디 그룹 데이터

---

## 🚀 시작하기

### 필수 요구사항

- **Node.js**: 18.x 이상
- **npm**: 9.x 이상 (또는 pnpm 8.x 이상)

### 설치 및 실행

```bash
# 1. 의존성 설치
npm install

# 또는 pnpm 사용 시
pnpm install

# 2. 개발 서버 실행
npm run dev

# 3. 브라우저에서 열기
# http://localhost:5173 (기본 포트)
```

### 프로덕션 빌드

```bash
# 빌드
npm run build

# 빌드 결과물은 dist/ 폴더에 생성됩니다
```

---

## 📁 프로젝트 구조

```
CS-AI_frontend_init/
├── src/
│   ├── app/                          # 애플리케이션 메인 디렉토리
│   │   ├── App.tsx                   # 루트 컴포넌트 (라우팅 로직)
│   │   ├── components/               # 페이지 및 기능 컴포넌트
│   │   │   ├── LobbyPage.tsx         # 스터디 그룹 목록 페이지
│   │   │   ├── GroupDetailPage.tsx   # 그룹 상세 페이지
│   │   │   ├── MyPage.tsx            # 마이페이지
│   │   │   ├── InterviewRoomPage.tsx # 화상 면접 페이지
│   │   │   ├── ReportDetailPage.tsx  # 면접 리포트 페이지
│   │   │   ├── RecruitCalendarPage.tsx # 채용 캘린더
│   │   │   ├── SignupPage.tsx        # 회원가입 페이지
│   │   │   ├── LoginDialog.tsx       # 로그인 다이얼로그
│   │   │   ├── CreateGroupDialog.tsx # 그룹 생성 다이얼로그
│   │   │   ├── Header.tsx            # 공통 헤더
│   │   │   ├── Footer.tsx            # 공통 푸터
│   │   │   └── ui/                   # shadcn/ui 커스텀 컴포넌트
│   │   └── contexts/                 # React Context
│   │       ├── NavigationContext.tsx # 페이지 네비게이션 상태
│   │       └── GroupContext.tsx      # 그룹 데이터 관리
│   ├── assets/                       # 정적 파일 (이미지, 폰트 등)
│   ├── lib/                          # 유틸리티 함수
│   ├── styles/                       # 전역 스타일
│   └── main.tsx                      # 애플리케이션 엔트리 포인트
├── index.html                        # HTML 템플릿
├── vite.config.ts                    # Vite 설정
├── package.json                      # 프로젝트 의존성
├── postcss.config.mjs                # PostCSS 설정
└── .gitignore                        # Git 무시 파일
```

---

## ✨ 주요 기능

### 1️⃣ 홈 페이지 (`/`)
- 랜딩 페이지
- 추천 스터디 그룹 프리뷰
- 로그인 시 "내 스터디" 캐러셀 표시

### 2️⃣ 스터디 로비 (`/lobby`)
- 스터디 그룹 검색 및 필터링
- 기술 스택/직무별 카테고리 필터
- 그룹 생성 기능
- 실시간 활성 세션 표시

### 3️⃣ 그룹 상세 페이지 (`/group`)
- 그룹 정보 및 멤버 목록
- 그룹 노트 (공유 메모)
- 면접 세션 시작 버튼
- 그룹 나가기 기능

### 4️⃣ 화상 면접 룸 (`/interview`)
- 실시간 화상 통화
- 면접 질문 패널
- AI 피드백 패널
- 실시간 채팅
- 참여자 목록
- 면접 컨트롤 (음소거, 카메라 on/off, 녹화)

### 5️⃣ 마이페이지 (`/mypage`)
- 사용자 프로필 관리
- 참여 중인 스터디 목록
- 면접 리포트 히스토리
- 통계 정보

### 6️⃣ 면접 리포트 (`/report`)
- 면접 성과 분석
- AI 평가 및 피드백
- 개선 제안사항
- 차트 시각화

### 7️⃣ 채용 캘린더 (`/recruit-calendar`)
- 주요 IT 기업 채용 일정
- 날짜별 지원 기한 표시
- 관심 기업 알림 설정

### 8️⃣ 회원가입/로그인
- 일반 회원가입
- 소셜 로그인 (Google, GitHub, Kakao)

---

## 🔌 백엔드 API 요구사항

현재 프론트엔드는 **Mock 데이터**로 작동하고 있습니다. 백엔드 통합을 위해 다음 API 엔드포인트가 필요합니다:

### 🔐 인증 API

#### `POST /api/auth/signup`
회원가입
```typescript
// Request
{
  email: string;
  password: string;
  name: string;
  phone?: string;
}

// Response
{
  success: boolean;
  user: {
    id: string;
    email: string;
    name: string;
  };
  token: string;
}
```

#### `POST /api/auth/login`
로그인
```typescript
// Request
{
  email: string;
  password: string;
}

// Response
{
  success: boolean;
  user: {
    id: string;
    email: string;
    name: string;
    profileImage?: string;
  };
  token: string;
}
```

#### `POST /api/auth/social-login`
소셜 로그인
```typescript
// Request
{
  provider: "google" | "github" | "kakao";
  token: string;
}

// Response
{
  success: boolean;
  user: User;
  token: string;
}
```

### 👥 그룹 API

#### `GET /api/groups`
스터디 그룹 목록 조회
```typescript
// Query Parameters
{
  category?: string;
  keyword?: string;
  status?: "recruiting" | "full" | "in-progress";
  page?: number;
  limit?: number;
}

// Response
{
  groups: Group[];
  total: number;
  page: number;
}

interface Group {
  id: string;
  title: string;
  description: string;
  categories: string[];
  currentMembers: number;
  maxMembers: number;
  createdBy: string;
  createdAt: string;
  status: "recruiting" | "full" | "in-progress";
  hasActiveSession?: boolean;
  sessionStartedAt?: string;
  activeParticipants?: number;
}
```

#### `POST /api/groups`
스터디 그룹 생성
```typescript
// Request
{
  title: string;
  description: string;
  categories: string[];
  maxMembers: number;
  techStack: string[];
}

// Response
{
  success: boolean;
  group: Group;
}
```

#### `GET /api/groups/:id`
그룹 상세 정보 조회
```typescript
// Response
{
  group: Group;
  members: Member[];
  notes: Note[];
}

interface Member {
  id: string;
  name: string;
  role: "leader" | "member";
  joinedAt: string;
  profileImage?: string;
}

interface Note {
  id: string;
  content: string;
  color: string;
  createdBy: string;
  createdAt: string;
}
```

#### `POST /api/groups/:id/join`
그룹 참여 신청
```typescript
// Response
{
  success: boolean;
  message: string;
}
```

#### `DELETE /api/groups/:id/leave`
그룹 나가기
```typescript
// Response
{
  success: boolean;
}
```

### 🎥 면접 세션 API

#### `POST /api/sessions/start`
면접 세션 시작
```typescript
// Request
{
  groupId: string;
}

// Response
{
  success: boolean;
  sessionId: string;
  webrtcConfig: {
    iceServers: RTCIceServer[];
  };
}
```

#### `POST /api/sessions/:id/end`
면접 세션 종료
```typescript
// Response
{
  success: boolean;
  reportId: string;
}
```

#### `GET /api/sessions/:id/questions`
면접 질문 목록
```typescript
// Response
{
  questions: Question[];
}

interface Question {
  id: string;
  text: string;
  category: string;
  difficulty: "쉬움" | "보통" | "어려움";
}
```

#### `POST /api/sessions/:id/questions`
질문 추가
```typescript
// Request
{
  text: string;
  category: string;
}

// Response
{
  success: boolean;
  question: Question;
}
```

### 🤖 AI 피드백 API

#### `POST /api/ai/feedback`
면접 답변에 대한 AI 피드백 생성
```typescript
// Request
{
  questionId: string;
  answer: string; // 음성 → 텍스트 변환된 답변
  videoUrl?: string; // 녹화 영상 URL (선택사항)
}

// Response
{
  feedback: {
    score: number; // 0-100
    strengths: string[];
    weaknesses: string[];
    suggestions: string[];
    detailedAnalysis: string;
  };
}
```

### 📊 리포트 API

#### `GET /api/reports/:id`
면접 리포트 상세 조회
```typescript
// Response
{
  report: {
    id: string;
    sessionId: string;
    groupTitle: string;
    date: string;
    duration: number; // 분 단위
    participantsCount: number;
    overallScore: number;
    categories: {
      name: string;
      score: number;
    }[];
    questions: {
      id: string;
      text: string;
      answer: string;
      aiFeedback: AIFeedback;
    }[];
    improvements: string[];
  };
}
```

#### `GET /api/users/me/reports`
내 면접 리포트 목록
```typescript
// Response
{
  reports: ReportSummary[];
}

interface ReportSummary {
  id: string;
  groupTitle: string;
  date: string;
  score: number;
  participantsCount: number;
}
```

### 👤 사용자 API

#### `GET /api/users/me`
내 프로필 조회
```typescript
// Response
{
  user: {
    id: string;
    email: string;
    name: string;
    phone?: string;
    profileImage?: string;
    joinedGroups: Group[];
    totalInterviews: number;
    averageScore: number;
  };
}
```

#### `PUT /api/users/me`
프로필 수정
```typescript
// Request
{
  name?: string;
  phone?: string;
  profileImage?: string;
}

// Response
{
  success: boolean;
  user: User;
}
```

### 🔔 알림 API

#### `GET /api/notifications`
알림 목록
```typescript
// Response
{
  notifications: Notification[];
}

interface Notification {
  id: string;
  type: "join_request" | "session_start" | "report_ready";
  message: string;
  data: any;
  read: boolean;
  createdAt: string;
}
```

#### `POST /api/notifications/:id/actions`
알림 액션 (승인/거절)
```typescript
// Request
{
  action: "approve" | "reject";
}

// Response
{
  success: boolean;
}
```

### 📅 채용 캘린더 API

#### `GET /api/recruit-calendar`
채용 일정 조회
```typescript
// Query Parameters
{
  year: number;
  month: number;
}

// Response
{
  events: RecruitEvent[];
}

interface RecruitEvent {
  id: string;
  company: string;
  position: string;
  deadline: string; // ISO 8601 format
  link?: string;
}
```

---

## 🌍 환경 변수

프로젝트 루트에 `.env.local` 파일을 생성하고 다음 변수를 설정하세요:

```env
# API Base URL
VITE_API_BASE_URL=http://localhost:8000/api

# WebRTC Configuration (TURN/STUN 서버)
VITE_WEBRTC_STUN_SERVER=stun:stun.l.google.com:19302
VITE_WEBRTC_TURN_SERVER=
VITE_WEBRTC_TURN_USERNAME=
VITE_WEBRTC_TURN_CREDENTIAL=

# OAuth Client IDs
VITE_GOOGLE_CLIENT_ID=
VITE_GITHUB_CLIENT_ID=
VITE_KAKAO_CLIENT_ID=

# Feature Flags
VITE_ENABLE_AI_FEEDBACK=true
VITE_ENABLE_VIDEO_RECORDING=true
```

---

## 💻 개발 가이드

### 페이지 추가하기

1. `src/app/components/`에 새 페이지 컴포넌트 생성
2. `src/app/contexts/NavigationContext.tsx`의 `Page` 타입에 페이지 추가
3. `src/app/App.tsx`에 라우팅 로직 추가

### API 통합 가이드

현재 TODO 주석으로 표시된 부분을 백엔드 API로 교체해야 합니다:

```typescript
// 예시: LoginDialog.tsx
const handleLogin = async () => {
  try {
    // TODO: 실제 로그인 API 호출
    // const response = await fetch(`${import.meta.env.VITE_API_BASE_URL}/auth/login`, {
    //   method: 'POST',
    //   headers: { 'Content-Type': 'application/json' },
    //   body: JSON.stringify({ email, password })
    // });
    // const data = await response.json();
    // localStorage.setItem('token', data.token);
    
    setIsLoggedIn(true);
    onClose();
  } catch (error) {
    console.error('Login failed:', error);
  }
};
```

### API 통합이 필요한 파일 목록

다음 파일들에 `TODO: 실제 API 호출` 주석이 있습니다:

1. `src/app/components/LoginDialog.tsx` - 로그인, 소셜 로그인
2. `src/app/components/SignupPage.tsx` - 회원가입
3. `src/app/components/LobbyPage.tsx` - 그룹 검색 및 필터링
4. `src/app/components/NotificationDropdown.tsx` - 알림 승인/거절
5. `src/app/contexts/GroupContext.tsx` - 그룹 데이터 (현재 Mock 데이터)

### HTTP 클라이언트 설정 권장사항

```typescript
// src/lib/api.ts (새로 생성)
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

export async function apiCall<T>(
  endpoint: string,
  options?: RequestInit
): Promise<T> {
  const token = localStorage.getItem('token');
  
  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
      ...options?.headers,
    },
  });

  if (!response.ok) {
    throw new Error(`API Error: ${response.status}`);
  }

  return response.json();
}
```

### WebRTC 통합

화상 면접 기능을 위해 WebRTC 시그널링 서버가 필요합니다:

- **Socket.io** 또는 **WebSocket** 기반 시그널링 서버 구현 필요
- TURN 서버 설정 (NAT traversal을 위함)
- 권장 라이브러리: `simple-peer` 또는 네이티브 WebRTC API

---

## 🔍 테스트

```bash
# 현재 테스트 설정 없음
# 추후 Vitest + React Testing Library 추가 예정
```

---

## 📦 배포

### Vercel 배포 (권장)

```bash
# Vercel CLI 설치
npm i -g vercel

# 배포
vercel
```

### Netlify 배포

```bash
# 빌드
npm run build

# Netlify에 dist/ 폴더 배포
```

### 환경 변수 설정

배포 플랫폼에서 위 [환경 변수](#-환경-변수) 섹션의 모든 변수를 설정해야 합니다.

---

## 🤝 백엔드 팀과의 협업 체크리스트

- [ ] API Base URL 확정 및 CORS 설정
- [ ] 인증 방식 합의 (JWT, Session 등)
- [ ] API 스펙 문서 공유 (Swagger/OpenAPI 권장)
- [ ] WebRTC 시그널링 서버 구축
- [ ] TURN/STUN 서버 설정
- [ ] 파일 업로드 방식 결정 (프로필 이미지, 녹화 영상)
- [ ] 에러 응답 포맷 통일
- [ ] 페이지네이션 방식 합의
- [ ] WebSocket/Socket.io 이벤트 정의 (실시간 채팅, 알림)

---

## 📄 라이선스

이 프로젝트는 Figma Make를 통해 생성되었으며, 팀 프로젝트에서 자유롭게 사용 가능합니다.

---

## 📞 문의

프론트엔드 관련 문의사항은 팀 프론트엔드 개발자에게 연락 주세요.

**Original Figma Design**: https://www.figma.com/design/sAwoeKxChbvGEEReigopgU/CS-AI