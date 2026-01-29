# 실시간 채팅 API 명세서

## 개요

본 문서는 WebSocket 기반 실시간 채팅 기능의 API 명세서입니다. STOMP 프로토콜을 사용하여 메시지를 주고받습니다.

## 주요 기능

- 실시간 텍스트 채팅
- 세션 입장/퇴장 시스템 메시지
- 참가자 목록 실시간 갱신
- 최대 4명 인원 제한
- 세션 참여 여부 검증

---

## WebSocket 연결

### 엔드포인트

```
ws://localhost:8080/ws/chat
wss://your-domain.com/ws/chat  (배포 환경)
```

### 연결 방법

1. **SockJS 사용** (브라우저 호환성)
2. **STOMP 프로토콜** 사용
3. **인증 필요** (HTTP 세션 쿠키 포함)

### 연결 예시 (JavaScript)

```javascript
const socket = new SockJS('ws://localhost:8080/ws/chat');
const stompClient = Stomp.over(socket);

stompClient.connect(
    {}, // 헤더 (인증은 쿠키로 자동 전달)
    function(frame) {
        console.log('Connected: ' + frame);
        // 구독 시작
    },
    function(error) {
        console.error('Connection error: ' + error);
    }
);
```

---

## STOMP 엔드포인트

### 1. 구독 (Subscribe) - 메시지 수신

**엔드포인트:** `/topic/room/{sessionId}`

**설명:** 특정 세션 방의 메시지를 구독합니다. 구독 시 자동으로 입장 처리가 됩니다.

**예시:**
```javascript
stompClient.subscribe('/topic/room/1', function(message) {
    const data = JSON.parse(message.body);
    // 메시지 처리
});
```

**동작:**
- 구독 시 자동으로 세션에 입장 처리
- 입장 메시지(`SystemMessage`) 브로드캐스트
- 이후 모든 메시지 수신 가능

---

### 2. 전송 (Send) - 메시지 발신

**엔드포인트:** `/app/chat.send`

**설명:** 채팅 메시지를 전송합니다.

**요청 형식:**
```json
{
    "sessionId": 1,
    "content": "안녕하세요"
}
```

**예시:**
```javascript
const message = {
    sessionId: 1,
    content: "안녕하세요"
};

stompClient.send('/app/chat.send', {}, JSON.stringify(message));
```

**응답:** 
- 성공 시: 같은 세션의 모든 참가자에게 브로드캐스트
- 실패 시: 에러 메시지(`SystemMessage`) 브로드캐스트

---

## 메시지 타입

### 1. ChatMessage (일반 채팅 메시지)

**수신 형식:**
```json
{
    "sessionId": 1,
    "userId": 123,
    "nickname": "홍길동",
    "content": "안녕하세요",
    "timestamp": "2026-01-29T10:30:00"
}
```

**필드 설명:**
- `sessionId`: 세션 방 ID
- `userId`: 발신자 사용자 ID
- `nickname`: 발신자 닉네임
- `content`: 메시지 내용
- `timestamp`: 전송 시간 (ISO 8601 형식)

---

### 2. SystemMessage (시스템 메시지)

**수신 형식:**
```json
{
    "type": "ENTER",
    "sessionId": 1,
    "userId": 123,
    "nickname": "홍길동",
    "participants": [123, 456, 789],
    "timestamp": "2026-01-29T10:30:00"
}
```

**타입 (type):**
- `ENTER`: 입장 메시지
- `LEAVE`: 퇴장 메시지
- `ERROR`: 에러 메시지

**필드 설명:**
- `type`: 메시지 타입 (ENTER, LEAVE, ERROR)
- `sessionId`: 세션 방 ID
- `userId`: 사용자 ID (ERROR 타입일 경우 null)
- `nickname`: 닉네임 또는 에러 메시지 (ERROR 타입일 경우 에러 메시지)
- `participants`: 참가자 목록 (userId 리스트, ERROR 타입일 경우 null)
- `timestamp`: 시간 (ISO 8601 형식)

**에러 메시지 예시:**
```json
{
    "type": "ERROR",
    "sessionId": 1,
    "userId": null,
    "nickname": "세션 참가 인원이 가득 찼습니다. (최대 4명)",
    "participants": null,
    "timestamp": "2026-01-29T10:30:00"
}
```

---

## 전체 Flow

### 1. 연결 및 입장

```
1. WebSocket 연결 (ws://localhost:8080/ws/chat)
   ↓
2. STOMP 연결 (CONNECT)
   ↓
3. 세션 방 구독 (/topic/room/{sessionId})
   ↓
4. 자동 입장 처리
   - 중복 입장 체크
   - 다른 방 자동 퇴장
   - 최대 4명 제한 체크
   - DB 저장
   ↓
5. 입장 메시지 브로드캐스트 (SystemMessage.ENTER)
```

### 2. 메시지 전송

```
1. 메시지 전송 (/app/chat.send)
   ↓
2. 인증 확인
   ↓
3. 세션 참여 여부 검증
   ↓
4. 메시지 브로드캐스트 (/topic/room/{sessionId})
```

### 3. 연결 해제 및 퇴장

```
1. WebSocket 연결 해제
   ↓
2. 자동 퇴장 처리
   - DB 삭제
   ↓
3. 퇴장 메시지 브로드캐스트 (SystemMessage.LEAVE)
```

---

## 제약 사항

### 1. 인원 제한
- 세션당 최대 4명까지 참여 가능
- 5번째 사용자 입장 시도 시 에러 메시지 반환

### 2. 중복 입장 방지
- 같은 사용자가 같은 세션에 중복 입장 불가
- 재구독 시 무시됨

### 3. 단일 세션 참여
- 한 사용자는 한 번에 하나의 세션에만 참여 가능
- 다른 세션 구독 시 이전 세션에서 자동 퇴장

### 4. 세션 참여 검증
- 세션에 참여하지 않은 사용자는 메시지 전송 불가
- 참여하지 않은 사용자의 메시지는 무시되고 에러 메시지 반환

---

## 에러 처리

### 에러 메시지 타입

모든 에러는 `SystemMessage`의 `ERROR` 타입으로 브로드캐스트됩니다.

**주요 에러 메시지:**
- `"인증이 필요합니다."` - 인증되지 않은 사용자
- `"사용자를 찾을 수 없습니다."` - 사용자 정보 조회 실패
- `"세션을 찾을 수 없습니다."` - 존재하지 않는 세션
- `"세션 참가 인원이 가득 찼습니다. (최대 4명)"` - 인원 제한 초과
- `"이미 참가 중인 세션입니다."` - 중복 입장 시도
- `"세션에 참여하지 않았습니다."` - 참여하지 않은 사용자의 메시지 전송
- `"잘못된 세션 ID 형식입니다."` - 잘못된 sessionId 형식
- `"입장 처리 중 오류가 발생했습니다."` - 기타 입장 오류
- `"메시지 전송 중 오류가 발생했습니다."` - 기타 메시지 전송 오류

---

## 클라이언트 구현 예시

### 전체 예시 코드 (JavaScript)

```javascript
let stompClient = null;
let sessionId = 1; // 세션 ID

// 1. WebSocket 연결
function connect() {
    const socket = new SockJS('ws://localhost:8080/ws/chat');
    stompClient = Stomp.over(socket);
    
    stompClient.connect(
        {},
        function(frame) {
            console.log('Connected: ' + frame);
            
            // 2. 세션 방 구독 (구독 시 자동 입장)
            stompClient.subscribe('/topic/room/' + sessionId, function(message) {
                const data = JSON.parse(message.body);
                handleMessage(data);
            });
        },
        function(error) {
            console.error('Connection error: ' + error);
        }
    );
}

// 3. 메시지 처리
function handleMessage(data) {
    if (data.type === 'ENTER' || data.type === 'LEAVE') {
        // 시스템 메시지
        console.log(`[시스템] ${data.nickname}님이 ${data.type === 'ENTER' ? '입장' : '퇴장'}했습니다.`);
        console.log(`참가자: ${data.participants.length}명`);
    } else if (data.type === 'ERROR') {
        // 에러 메시지
        console.error(`[에러] ${data.nickname}`);
    } else {
        // 일반 채팅 메시지
        console.log(`${data.nickname}: ${data.content}`);
    }
}

// 4. 메시지 전송
function sendMessage(content) {
    if (!stompClient || !stompClient.connected) {
        console.error('WebSocket이 연결되지 않았습니다.');
        return;
    }
    
    const message = {
        sessionId: sessionId,
        content: content
    };
    
    stompClient.send('/app/chat.send', {}, JSON.stringify(message));
}

// 5. 연결 해제
function disconnect() {
    if (stompClient !== null) {
        stompClient.disconnect();
    }
}

// 사용 예시
connect();
sendMessage('안녕하세요!');
// ... 나중에
disconnect();
```

---

## 인증

### 인증 방법
- HTTP 세션 기반 인증
- WebSocket 연결 시 쿠키 자동 포함
- 로그인 후 생성된 세션 쿠키가 필요

### 인증 실패 시
- WebSocket 연결은 가능하지만
- 구독/메시지 전송 시 에러 메시지 반환

---

## 참고 사항

### 개발 환경
- 엔드포인트: `ws://localhost:8080/ws/chat`
- CORS: 모든 origin 허용 (`*`)

### 배포 환경
- 엔드포인트: `wss://your-domain.com/ws/chat`
- CORS: 지정된 도메인만 허용
- Nginx에서 WSS → WS reverse proxy 설정 필요

### 브라우저 호환성
- SockJS 사용으로 모든 브라우저 지원
- WebSocket을 지원하지 않는 브라우저는 자동으로 폴백

---

## 변경 이력

- 2026-01-29: 초기 버전 작성
  - 실시간 채팅 기능
  - 입장/퇴장 시스템 메시지
  - 최대 4명 제한
  - 에러 처리
