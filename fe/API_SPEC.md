# Backend API 명세서

> Frontend 연동을 위한 Backend API 스펙 문서  
> **Base URL**: `http://localhost:8080`

---

## 인증 API

### POST /api/auth/signup
회원가입

**Request Body**:
```json
{
  "email": "user@example.com",
  "password": "password123",
  "nickname": "홍길동",
  "phone": "010-1234-5678"
}
```

**Response** (`200 OK`):
```json
{
  "success": true,
  "data": {
    "userId": 1,
    "email": "user@example.com",
    "nickname": "홍길동"
  },
  "message": "회원가입 성공"
}
```

---

### POST /api/auth/login
로그인 (Session 기반)

**Request Body**:
```json
{
  "email": "user@example.com",
  "password": "password123"
}
```

**Response** (`200 OK`):
```json
{
  "success": true,
  "data": {
    "userId": 1,
    "email": "user@example.com",
    "nickname": "홍길동",
    "sessionId": "JSESSIONID-VALUE"
  }
}
```

**Set-Cookie**: `JSESSIONID=xxx; Path=/; HttpOnly`

---

### POST /api/auth/logout
로그아웃

**Response** (`200 OK`):
```json
{
  "success": true,
  "message": "로그아웃 성공"
}
```

---

### GET /api/auth/me
현재 로그인 사용자 정보

**Response** (`200 OK`):
```json
{
  "userId": 1,
  "email": "user@example.com",
  "nickname": "홍길동",
  "createdAt": "2026-01-20T10:00:00"
}
```

---

## 그룹 API

### GET /api/groups
그룹 목록 조회

**Query Parameters**:
- `page` (optional): 페이지 번호 (default: 1)
- `pageSize` (optional): 페이지 크기 (default: 20)
- `major` (optional): 대분류 필터
- `middle` (optional): 중분류 필터
- `minor` (optional): 소분류 필터

**Response** (`200 OK`):
```json
{
  "items": [
    {
      "id": "1",
      "title": "네이버 백엔드 면접 스터디",
      "description": "네이버 백엔드 개발자 직무를 준비하는 스터디입니다.",
      "categories": ["백엔드 개발"],
      "currentMembers": 3,
      "maxMembers": 4,
      "createdBy": "김철수",
      "createdAt": "2026-01-20T14:00:00",
      "status": "recruiting",
      "hasActiveSession": true
    }
  ],
  "total": 50,
  "page": 1,
  "pageSize": 20
}
```

---

### POST /api/groups
그룹 생성

**Request Body**:
```json
{
  "title": "네이버 백엔드 면접 스터디",
  "description": "네이버 백엔드 개발자 직무를 준비하는 스터디입니다.",
  "maxMembers": 4,
  "categories": ["백엔드 개발", "Java/Kotlin", "Spring Boot"],
  "interviewTopics": ["자료구조", "알고리즘", "Spring"]
}
```

**Response** (`201 Created`):
```json
{
  "success": true,
  "data": {
    "groupId": "123",
    "title": "네이버 백엔드 면접 스터디"
  }
}
```

---

### GET /api/groups/{groupId}
그룹 상세 조회

**Response** (`200 OK`):
```json
{
  "groupId": 1,
  "title": "네이버 백엔드 면접 스터디",
  "description": "네이버 백엔드 개발자 직무를 준비하는 스터디입니다.",
  "jobTags": ["백엔드 개발"],
  "currentMemberCount": 3,
  "maxMembers": 4,
  "recruiting": true,
  "createdAt": "2026-01-20T14:00:00",
  "leader": {
    "userId": 1,
    "nickname": "김철수"
  },
  "members": [
    {
      "userId": 1,
      "nickname": "김철수",
      "role": "LEADER",
      "joinedAt": "2026-01-20"
    },
    {
      "userId": 2,
      "nickname": "이영희",
      "role": "MEMBER",
      "joinedAt": "2026-01-21"
    }
  ],
  "recentMemos": []
}
```

---

### POST /api/groups/{groupId}/join
그룹 참여

**Response** (`200 OK`):
```json
{
  "success": true,
  "message": "그룹에 참여했습니다."
}
```

---

### DELETE /api/groups/{groupId}/leave
그룹 나가기

**Response** (`200 OK`):
```json
{
  "success": true,
  "message": "그룹에서 나갔습니다."
}
```

---

## 면접 세션 API

### POST /api/interviews/sessions
면접 세션 생성

**Request Body**:
```json
{
  "groupId": "123",
  "title": "네이버 백엔드 모의 면접",
  "topics": ["Spring", "JPA", "알고리즘"]
}
```

**Response** (`201 Created`):
```json
{
  "success": true,
  "data": {
    "sessionId": "session-123",
    "groupId": "123",
    "createdAt": "2026-01-29T15:00:00"
  }
}
```

---

### GET /api/interviews/{sessionId}
면접 세션 상세 조회

**Response** (`200 OK`):
```json
{
  "sessionId": "session-123",
  "groupId": "123",
  "title": "네이버 백엔드 모의 면접",
  "topics": ["Spring", "JPA"],
  "participants": [
    {
      "userId": 1,
      "nickname": "김철수",
      "role": "interviewer"
    }
  ],
  "startedAt": "2026-01-29T15:00:00",
  "endedAt": null,
  "status": "in_progress"
}
```

---

### POST /api/interviews/{sessionId}/feedback
면접 피드백 요청

**Request Body**:
```json
{
  "sessionId": "session-123",
  "transcript": "면접 STT 텍스트...",
  "duration": 3600
}
```

**Response** (`200 OK`):
```json
{
  "success": true,
  "data": {
    "feedbackId": "feedback-456",
    "analysis": {
      "speechSpeed": 120,
      "clarity": 85,
      "keywords": ["Spring", "Bean", "DI"],
      "suggestions": ["더 구체적인 예시 필요", "목소리 크기 적절"]
    }
  }
}
```

---

## AI API

### POST /api/ai/topics
면접 주제 생성

**Request Body**:
```json
{
  "jobCategory": "백엔드 개발",
  "skills": ["Spring Boot", "JPA"],
  "difficulty": "medium"
}
```

**Response** (`200 OK`):
```json
{
  "topics": [
    {
      "id": "topic-1",
      "title": "Spring Bean 생명주기",
      "description": "Bean의 생성부터 소멸까지",
      "difficulty": "medium"
    }
  ]
}
```

---

### POST /api/ai/feedback
AI 면접 피드백 생성

**Request Body**:
```json
{
  "transcript": "STT 결과 텍스트",
  "topic": "Spring Bean",
  "duration": 300
}
```

**Response** (`200 OK`):
```json
{
  "feedbackId": "fb-123",
  "overallScore": 78,
  "strengths": ["명확한 설명", "좋은 예시"],
  "improvements": ["더 깊은 이해 필요"],
  "detailedFeedback": "..."
}
```

---

## WebSocket (WebRTC Signaling)

### WS /ws/signaling
WebRTC 시그널링

**연결**: `ws://localhost:8080/ws/signaling`

**메시지 형식**:
```json
{
  "type": "offer|answer|ice-candidate",
  "from": "user-123",
  "to": "user-456",
  "sessionId": "session-789",
  "payload": {
    // SDP or ICE candidate
  }
}
```

---

## 공통 에러 응답

### 400 Bad Request
```json
{
  "success": false,
  "message": "잘못된 요청입니다.",
  "code": "INVALID_REQUEST"
}
```

### 401 Unauthorized
```json
{
  "success": false,
  "message": "인증이 필요합니다.",
  "code": "UNAUTHORIZED"
}
```

### 403 Forbidden
```json
{
  "success": false,
  "message": "권한이 없습니다.",
  "code": "FORBIDDEN"
}
```

### 404 Not Found
```json
{
  "success": false,
  "message": "리소스를 찾을 수 없습니다.",
  "code": "NOT_FOUND"
}
```

### 500 Internal Server Error
```json
{
  "success": false,
  "message": "서버 오류가 발생했습니다.",
  "code": "INTERNAL_ERROR"
}
```
