# 백엔드 API 부재로 Mock 사용 중인 기능

> **최종 업데이트**: 2026-01-30  
> **환경 설정**: `.env.local`에서 `VITE_USE_MOCK_DATA=false`

---

## 📊 현황 요약

**프론트엔드 백엔드 연동 현황**: 약 60% 완료

- ✅ **완전 연동 완료**: 인증, 그룹 관리, 메모, AI 요청, 직무 목록
- ❌ **Mock 사용 중**: 알림, 면접 질문, 세션 보고서, AI 피드백 등 (백엔드 API 미구현)

---

## ✅ 백엔드 API 완전 연동 완료

다음 기능들은 **Mock 데이터 없이** 백엔드 API와 완전히 연동되어 작동합니다:

### 1. 인증 (AuthContext)
- 회원가입, 로그인, 로그아웃
- 사용자 정보 조회
- 세션 관리

### 2. 그룹 관리
- 그룹 목록 조회 (필터링, 검색, 페이징)
- 그룹 생성
- 그룹 상세 조회
- 그룹 삭제 (리더 전용)

### 3. 그룹 메모 (GroupNotes)
- 메모 CRUD 전체 기능
- 실시간 데이터 동기화
- 작성자 기반 권한 제어

### 4. AI 요청
- AI 주제 생성 요청
- AI 질문 생성 요청

### 5. 직무 목록 (JobSelector)
- NCS 기반 직무 목록 조회

---

## ❌ 백엔드 API 부재로 Mock 사용 중

다음 기능들은 **백엔드 API가 아직 구현되지 않아** Mock 데이터를 사용합니다:

### 1. 알림 (NotificationDropdown.tsx)

**위치**: Header 우측 상단 알림 아이콘

**현재 상태**: Mock 데이터 사용
```typescript
const MOCK_NOTIFICATIONS: Notification[] = [
  { id: "1", title: "새로운 면접 세션", group: "네이버 백엔드 스터디", ... }
];
```

**필요 백엔드 API**:
- `GET /api/notifications` - 사용자 알림 목록
- `PUT /api/notifications/{id}/read` - 알림 읽음 처리

**우선순위**: 🟢 낮음

**영향**: 사용자가 실시간 알림을 받을 수 없음

---

### 2. 마이페이지 - 사용자 그룹 목록 (MyPage.tsx)

**위치**: 마이페이지 > 참여 그룹 탭

**현재 상태**: Mock 데이터 사용 (console.warn 추가됨)
```typescript
const MOCK_GROUPS = [
  { id: "1", name: "네이버 백엔드 면접 스터디", role: "leader", ... }
];
```

**필요 백엔드 API**:
- `GET /api/users/me/groups` - 내가 참여한 그룹 목록

**우선순위**: 🔴 높음

**문서**: `fe/be수정사항/사용자그룹목록API추가.md`

**영향**: 사용자가 자신이 참여한 그룹 목록을 볼 수 없음

---

### 3. 마이페이지 - AI 분석 보고서 목록 (MyPage.tsx)

**위치**: 마이페이지 > 분석 보고서 탭

**현재 상태**: Mock 데이터 사용
```typescript
const MOCK_REPORTS: Report[] = [
  { id: "1", sessionDate: "2026-01-21", groupName: "네이버 백엔드...", ... }
];
```

**필요 백엔드 API**:
- `GET /api/users/me/reports` - 내 AI 분석 보고서 목록

**우선순위**: 🟡 중간

**영향**: 사용자가 과거 면접 세션 보고서를 볼 수 없음

---

### 4. 면접 질문 패널 (InterviewQuestionPanel.tsx)

**위치**: 면접룸 페이지 > 질문 패널

**현재 상태**: Mock 데이터 사용
```typescript
const MOCK_QUESTIONS: Question[] = [
  { id: "q1", category: "기술 역량", question: "Spring Framework의 IoC...", ... }
];
```

**필요 백엔드 API**:
- `GET /api/sessions/{sessionId}/questions` - 세션 질문 목록
- `POST /api/groups/{groupId}/sessions` - 세션 생성
- `PUT /api/sessions/{sessionId}/start` - 세션 시작
- `PUT /api/sessions/{sessionId}/end` - 세션 종료

**우선순위**: 🟡 중간

**영향**: 실제 면접 세션을 진행할 수 없음

---

### 5. 세션 상세 보고서 (ReportDetailPage.tsx)

**위치**: 보고서 페이지

**현재 상태**: Mock 데이터 사용
```typescript
const MOCK_REPORT = {
  sessionInfo: { title: "네이버 백엔드 면접 스터디", date: "2026-01-21", ... },
  studyTopics: ["Spring Boot", "JPA"],
  keyConceptsSummary: [...],
  questionDiscussions: [...]
};
```

**필요 백엔드 API**:
- `GET /api/sessions/{sessionId}/report` - 세션 상세 분석 보고서

**우선순위**: 🟢 낮음

**영향**: 면접 세션 후 상세 분석을 볼 수 없음

---

### 6. AI 피드백 패널 (AIFeedbackPanel.tsx)

**위치**: 면접룸 페이지 > AI 피드백 탭

**현재 상태**: Mock 데이터 사용
```typescript
const MOCK_FEEDBACK = {
  overallScore: 85,
  metrics: { content: 90, communication: 85, ... },
  feedback: [...],
  fillerWords: [...]
};
```

**필요 백엔드 API**:
- `GET /api/sessions/{sessionId}/ai-feedback` - AI 실시간 피드백
- WebSocket: `/ws/ai-feedback/{sessionId}` - 실시간 피드백 스트리밍 (선택)

**우선순위**: 🟢 낮음

**영향**: 실시간 AI 피드백을 받을 수 없음

---

## 📋 백엔드 API 개발 우선순위

### 🔴 높음 (핵심 기능 - 즉시 필요)

1. **그룹 참여/탈퇴**
   - `POST /api/groups/{groupId}/join`
   - `POST /api/groups/{groupId}/leave`
   - 📄 `fe/be수정사항/그룹참여탈퇴API추가.md`

2. **사용자 그룹 목록**
   - `GET /api/users/me/groups`
   - 📄 `fe/be수정사항/사용자그룹목록API추가.md`

### 🟡 중간 (면접 세션 - 주요 기능)

3. **면접 세션 관리**
   - `POST /api/groups/{groupId}/sessions` - 세션 생성
   - `PUT /api/sessions/{sessionId}/start` - 세션 시작
   - `PUT /api/sessions/{sessionId}/end` - 세션 종료
   - `GET /api/sessions/{sessionId}/questions` - 질문 목록

4. **사용자 보고서 목록**
   - `GET /api/users/me/reports`

### 🟢 낮음 (분석/알림 - 부가 기능)

5. **세션 분석 보고서**
   - `GET /api/sessions/{sessionId}/report`

6. **AI 피드백**
   - `GET /api/sessions/{sessionId}/ai-feedback`

7. **알림**
   - `GET /api/notifications`
   - `PUT /api/notifications/{id}/read`

---

## 🔧 프론트엔드 준비 상태

### ✅ 완전 준비 완료

다음 기능들은 **백엔드 API만 추가되면 즉시 연동 가능**:

- 그룹 참여/탈퇴 (`groupService.joinGroup/leaveGroup` 이미 구현)
- 사용자 그룹 목록 (MyPage에서 API 호출 준비 완료)

### ⏳ 추가 개발 필요

다음 기능들은 백엔드 API 추가 시 프론트엔드에서도 **추가 개발 필요**:

- 면접 세션 관리 (세션 생성/시작/종료 UI)
- AI 피드백 스트리밍 (WebSocket 연결 로직)
- 알림 실시간 업데이트 (WebSocket 또는 폴링)

---

## 📌 참고 문서

- **백엔드 수정 필요사항**: `fe/be수정사항/`
  - `그룹참여탈퇴API추가.md`
  - `사용자그룹목록API추가.md`
- **API 연동 현황**: `mock_data_status.md` (artifacts)
- **전체 API 매핑**: `api_integration_status.md` (artifacts)

---

## 💡 권장 개발 순서

### Phase 1: 핵심 기능 (즉시)
1. 그룹 참여/탈퇴 API
2. 사용자 그룹 목록 API

### Phase 2: 면접 세션 (주요)
3. 세션 생성/관리 API
4. 질문 목록 API
5. 사용자 보고서 목록 API

### Phase 3: 분석/알림 (부가)
6. 세션 보고서 API
7. AI 피드백 API
8. 알림 API

---

**작성일**: 2026-01-30  
**프론트엔드 팀**: Mock 제거 및 백엔드 연동 완료 (60%)  
**백엔드 팀**: API 개발 진행 필요 (8개 API 대기 중)
