# 프론트엔드 채팅 기능 구현 가이드라인

## 개요

본 문서는 백엔드에서 구현된 WebSocket 기반 실시간 채팅 기능을 프론트엔드에서 연동하는 방법을 설명합니다.

## 사전 준비사항

### 1. 필요한 라이브러리

**CDN 방식 (권장):**
```html
<script src="https://cdn.jsdelivr.net/npm/sockjs-client@1/dist/sockjs.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/stompjs@2.3.3/lib/stomp.min.js"></script>
```

**NPM 방식:**
```bash
npm install sockjs-client stompjs
```

```javascript
import SockJS from 'sockjs-client';
import Stomp from 'stompjs';
```

### 2. 백엔드 엔드포인트

- **개발 환경:** `ws://localhost:8080/ws/chat`
- **배포 환경:** `wss://your-domain.com/ws/chat`
- **인증:** HTTP 세션 쿠키 필요 (로그인 후 자동 포함)

---

## 구현 단계

### Step 1: WebSocket 연결 및 STOMP 초기화

```javascript
let stompClient = null;
let currentSessionId = null;

function connectWebSocket(sessionId) {
    // 1. SockJS로 WebSocket 연결
    const socket = new SockJS('ws://localhost:8080/ws/chat');
    
    // 2. STOMP 클라이언트 생성
    stompClient = Stomp.over(socket);
    
    // 3. 디버그 로그 비활성화 (선택사항)
    stompClient.debug = null;
    
    // 4. STOMP 연결
    stompClient.connect(
        {}, // 헤더 (인증은 쿠키로 자동 전달)
        function(frame) {
            console.log('WebSocket 연결 성공');
            onConnected(sessionId);
        },
        function(error) {
            console.error('WebSocket 연결 실패:', error);
            onConnectionError(error);
        }
    );
}

function onConnected(sessionId) {
    currentSessionId = sessionId;
    subscribeToRoom(sessionId);
}

function onConnectionError(error) {
    // 연결 실패 처리
    alert('채팅방 연결에 실패했습니다.');
}
```

---

### Step 2: 세션 방 구독 (자동 입장)

```javascript
function subscribeToRoom(sessionId) {
    if (!stompClient || !stompClient.connected) {
        console.error('WebSocket이 연결되지 않았습니다.');
        return;
    }
    
    // 구독 (이 구독이 실행되면 서버에서 자동으로 입장 처리됨)
    stompClient.subscribe('/topic/room/' + sessionId, function(message) {
        const data = JSON.parse(message.body);
        handleMessage(data);
    });
    
    // 구독 완료 후 UI 업데이트
    updateUIForConnected();
}
```

**중요:** 
- 구독(`subscribe`)을 호출하면 서버에서 자동으로 입장 처리가 됩니다.
- 입장 메시지(`SystemMessage.ENTER`)가 자동으로 브로드캐스트됩니다.
- 프론트엔드는 별도로 "입장" API를 호출할 필요가 없습니다.

---

### Step 3: 메시지 수신 및 처리

```javascript
function handleMessage(data) {
    // SystemMessage (입장/퇴장/에러)
    if (data.type === 'ENTER' || data.type === 'LEAVE' || data.type === 'ERROR') {
        handleSystemMessage(data);
    } 
    // ChatMessage (일반 채팅)
    else {
        handleChatMessage(data);
    }
}

function handleSystemMessage(data) {
    if (data.type === 'ENTER') {
        // 입장 메시지
        console.log(`${data.nickname}님이 입장했습니다.`);
        console.log(`현재 참가자: ${data.participants.length}명`);
        
        // UI 업데이트: 참가자 목록 갱신
        updateParticipantsList(data.participants);
        
        // 입장 알림 표시 (선택사항)
        showSystemMessage(`${data.nickname}님이 입장했습니다.`);
        
    } else if (data.type === 'LEAVE') {
        // 퇴장 메시지
        console.log(`${data.nickname}님이 퇴장했습니다.`);
        console.log(`현재 참가자: ${data.participants.length}명`);
        
        // UI 업데이트: 참가자 목록 갱신
        updateParticipantsList(data.participants);
        
        // 퇴장 알림 표시 (선택사항)
        showSystemMessage(`${data.nickname}님이 퇴장했습니다.`);
        
    } else if (data.type === 'ERROR') {
        // 에러 메시지
        console.error('에러:', data.nickname); // nickname 필드에 에러 메시지가 들어있음
        
        // 에러 알림 표시
        showErrorMessage(data.nickname);
    }
}

function handleChatMessage(data) {
    // 일반 채팅 메시지
    console.log(`${data.nickname}: ${data.content}`);
    
    // 채팅 UI에 메시지 추가
    displayChatMessage(data);
}

function updateParticipantsList(participants) {
    // participants는 userId 리스트 [123, 456, 789]
    // 필요시 사용자 정보를 조회해서 표시
    // 예: participants.forEach(userId => fetchUserInfo(userId));
}

function displayChatMessage(message) {
    // 채팅 메시지를 UI에 표시
    const messageElement = createMessageElement(message);
    chatContainer.appendChild(messageElement);
    scrollToBottom();
}

function showSystemMessage(text) {
    // 시스템 메시지 표시 (예: 토스트 알림)
    const systemMsg = createSystemMessageElement(text);
    chatContainer.appendChild(systemMsg);
}

function showErrorMessage(errorMessage) {
    // 에러 메시지 표시
    alert(errorMessage); // 또는 토스트 알림
}
```

---

### Step 4: 메시지 전송

```javascript
function sendMessage(content) {
    // 1. 연결 확인
    if (!stompClient || !stompClient.connected) {
        alert('채팅방에 연결되지 않았습니다.');
        return;
    }
    
    // 2. 세션 ID 확인
    if (!currentSessionId) {
        alert('세션 정보가 없습니다.');
        return;
    }
    
    // 3. 메시지 객체 생성
    const message = {
        sessionId: parseInt(currentSessionId),
        content: content.trim()
    };
    
    // 4. 빈 메시지 체크
    if (!message.content) {
        return;
    }
    
    // 5. 메시지 전송
    try {
        stompClient.send('/app/chat.send', {}, JSON.stringify(message));
        
        // 전송 성공 시 입력창 비우기
        clearMessageInput();
        
    } catch (error) {
        console.error('메시지 전송 실패:', error);
        alert('메시지 전송에 실패했습니다.');
    }
}
```

---

### Step 5: 연결 해제

```javascript
function disconnect() {
    if (stompClient !== null) {
        // WebSocket 연결 해제 (자동으로 퇴장 처리됨)
        stompClient.disconnect();
        stompClient = null;
    }
    
    currentSessionId = null;
    updateUIForDisconnected();
}

// 페이지 이탈 시 자동 해제
window.addEventListener('beforeunload', function() {
    disconnect();
});

// React의 경우 useEffect cleanup
useEffect(() => {
    return () => {
        disconnect();
    };
}, []);
```

**중요:**
- `disconnect()`를 호출하면 서버에서 자동으로 퇴장 처리가 됩니다.
- 퇴장 메시지(`SystemMessage.LEAVE`)가 자동으로 브로드캐스트됩니다.

---

## 전체 예시 코드

### React 예시

```jsx
import { useState, useEffect, useRef } from 'react';
import SockJS from 'sockjs-client';
import Stomp from 'stompjs';

function ChatRoom({ sessionId }) {
    const [messages, setMessages] = useState([]);
    const [participants, setParticipants] = useState([]);
    const [isConnected, setIsConnected] = useState(false);
    const [inputMessage, setInputMessage] = useState('');
    const stompClientRef = useRef(null);
    const messagesEndRef = useRef(null);

    // WebSocket 연결 및 구독
    useEffect(() => {
        if (!sessionId) return;

        // 1. WebSocket 연결
        const socket = new SockJS('ws://localhost:8080/ws/chat');
        const stompClient = Stomp.over(socket);
        stompClient.debug = null;
        stompClientRef.current = stompClient;

        // 2. STOMP 연결
        stompClient.connect(
            {},
            () => {
                console.log('WebSocket 연결 성공');
                setIsConnected(true);

                // 3. 구독 (자동 입장)
                stompClient.subscribe('/topic/room/' + sessionId, (message) => {
                    const data = JSON.parse(message.body);
                    handleMessage(data);
                });
            },
            (error) => {
                console.error('WebSocket 연결 실패:', error);
                setIsConnected(false);
            }
        );

        // cleanup: 컴포넌트 언마운트 시 연결 해제
        return () => {
            if (stompClientRef.current) {
                stompClientRef.current.disconnect();
                stompClientRef.current = null;
            }
        };
    }, [sessionId]);

    // 메시지 처리
    const handleMessage = (data) => {
        if (data.type === 'ENTER') {
            setParticipants(data.participants);
            setMessages(prev => [...prev, {
                type: 'system',
                text: `${data.nickname}님이 입장했습니다.`,
                participants: data.participants
            }]);
        } else if (data.type === 'LEAVE') {
            setParticipants(data.participants);
            setMessages(prev => [...prev, {
                type: 'system',
                text: `${data.nickname}님이 퇴장했습니다.`,
                participants: data.participants
            }]);
        } else if (data.type === 'ERROR') {
            alert(data.nickname); // 에러 메시지
        } else {
            // 일반 채팅 메시지
            setMessages(prev => [...prev, {
                type: 'chat',
                userId: data.userId,
                nickname: data.nickname,
                content: data.content,
                timestamp: data.timestamp
            }]);
        }
        
        // 스크롤 최하단으로
        scrollToBottom();
    };

    // 메시지 전송
    const sendMessage = () => {
        if (!inputMessage.trim() || !stompClientRef.current?.connected) {
            return;
        }

        const message = {
            sessionId: parseInt(sessionId),
            content: inputMessage.trim()
        };

        stompClientRef.current.send('/app/chat.send', {}, JSON.stringify(message));
        setInputMessage('');
    };

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    return (
        <div className="chat-room">
            <div className="chat-header">
                <h2>채팅방 ({participants.length}/4)</h2>
                <div className="status">
                    {isConnected ? '연결됨' : '연결 안 됨'}
                </div>
            </div>

            <div className="chat-messages">
                {messages.map((msg, index) => (
                    <div key={index} className={`message ${msg.type}`}>
                        {msg.type === 'system' ? (
                            <span className="system-text">{msg.text}</span>
                        ) : (
                            <>
                                <strong>{msg.nickname}:</strong> {msg.content}
                            </>
                        )}
                    </div>
                ))}
                <div ref={messagesEndRef} />
            </div>

            <div className="chat-input">
                <input
                    type="text"
                    value={inputMessage}
                    onChange={(e) => setInputMessage(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && sendMessage()}
                    placeholder="메시지 입력..."
                    disabled={!isConnected}
                />
                <button onClick={sendMessage} disabled={!isConnected}>
                    전송
                </button>
            </div>
        </div>
    );
}

export default ChatRoom;
```

### Vue 예시

```vue
<template>
    <div class="chat-room">
        <div class="chat-header">
            <h2>채팅방 ({{ participants.length }}/4)</h2>
            <div class="status">{{ isConnected ? '연결됨' : '연결 안 됨' }}</div>
        </div>

        <div class="chat-messages" ref="messagesContainer">
            <div
                v-for="(msg, index) in messages"
                :key="index"
                :class="['message', msg.type]"
            >
                <span v-if="msg.type === 'system'" class="system-text">
                    {{ msg.text }}
                </span>
                <template v-else>
                    <strong>{{ msg.nickname }}:</strong> {{ msg.content }}
                </template>
            </div>
        </div>

        <div class="chat-input">
            <input
                v-model="inputMessage"
                @keypress.enter="sendMessage"
                placeholder="메시지 입력..."
                :disabled="!isConnected"
            />
            <button @click="sendMessage" :disabled="!isConnected">전송</button>
        </div>
    </div>
</template>

<script>
import SockJS from 'sockjs-client';
import Stomp from 'stompjs';

export default {
    props: {
        sessionId: {
            type: Number,
            required: true
        }
    },
    data() {
        return {
            messages: [],
            participants: [],
            isConnected: false,
            inputMessage: '',
            stompClient: null
        };
    },
    mounted() {
        this.connect();
    },
    beforeUnmount() {
        this.disconnect();
    },
    methods: {
        connect() {
            const socket = new SockJS('ws://localhost:8080/ws/chat');
            this.stompClient = Stomp.over(socket);
            this.stompClient.debug = null;

            this.stompClient.connect(
                {},
                () => {
                    this.isConnected = true;
                    this.subscribe();
                },
                (error) => {
                    console.error('연결 실패:', error);
                    this.isConnected = false;
                }
            );
        },
        subscribe() {
            this.stompClient.subscribe('/topic/room/' + this.sessionId, (message) => {
                const data = JSON.parse(message.body);
                this.handleMessage(data);
            });
        },
        handleMessage(data) {
            if (data.type === 'ENTER' || data.type === 'LEAVE') {
                this.participants = data.participants;
                this.messages.push({
                    type: 'system',
                    text: `${data.nickname}님이 ${data.type === 'ENTER' ? '입장' : '퇴장'}했습니다.`
                });
            } else if (data.type === 'ERROR') {
                alert(data.nickname);
            } else {
                this.messages.push({
                    type: 'chat',
                    ...data
                });
            }
            this.$nextTick(() => {
                this.scrollToBottom();
            });
        },
        sendMessage() {
            if (!this.inputMessage.trim() || !this.isConnected) return;

            const message = {
                sessionId: this.sessionId,
                content: this.inputMessage.trim()
            };

            this.stompClient.send('/app/chat.send', {}, JSON.stringify(message));
            this.inputMessage = '';
        },
        disconnect() {
            if (this.stompClient) {
                this.stompClient.disconnect();
                this.stompClient = null;
            }
        },
        scrollToBottom() {
            const container = this.$refs.messagesContainer;
            if (container) {
                container.scrollTop = container.scrollHeight;
            }
        }
    }
};
</script>
```

### Vanilla JavaScript 예시

```javascript
class ChatRoom {
    constructor(sessionId) {
        this.sessionId = sessionId;
        this.stompClient = null;
        this.messages = [];
        this.participants = [];
        this.isConnected = false;
        
        this.init();
    }

    init() {
        this.setupUI();
        this.connect();
    }

    setupUI() {
        // UI 요소 생성 및 이벤트 리스너 설정
        this.messageInput = document.getElementById('messageInput');
        this.sendButton = document.getElementById('sendButton');
        this.messagesContainer = document.getElementById('messagesContainer');
        
        this.sendButton.addEventListener('click', () => this.sendMessage());
        this.messageInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.sendMessage();
        });
    }

    connect() {
        const socket = new SockJS('ws://localhost:8080/ws/chat');
        this.stompClient = Stomp.over(socket);
        this.stompClient.debug = null;

        this.stompClient.connect(
            {},
            () => {
                this.isConnected = true;
                this.onConnected();
            },
            (error) => {
                console.error('연결 실패:', error);
                this.isConnected = false;
                this.onConnectionError(error);
            }
        );
    }

    onConnected() {
        // 구독 (자동 입장)
        this.stompClient.subscribe('/topic/room/' + this.sessionId, (message) => {
            const data = JSON.parse(message.body);
            this.handleMessage(data);
        });
        
        this.updateUI();
    }

    handleMessage(data) {
        if (data.type === 'ENTER' || data.type === 'LEAVE') {
            this.participants = data.participants;
            this.addSystemMessage(
                `${data.nickname}님이 ${data.type === 'ENTER' ? '입장' : '퇴장'}했습니다.`
            );
        } else if (data.type === 'ERROR') {
            alert(data.nickname);
        } else {
            this.addChatMessage(data);
        }
    }

    sendMessage() {
        const content = this.messageInput.value.trim();
        if (!content || !this.isConnected) return;

        const message = {
            sessionId: this.sessionId,
            content: content
        };

        this.stompClient.send('/app/chat.send', {}, JSON.stringify(message));
        this.messageInput.value = '';
    }

    addChatMessage(message) {
        const messageElement = document.createElement('div');
        messageElement.className = 'message chat';
        messageElement.innerHTML = `
            <strong>${message.nickname}:</strong> ${message.content}
        `;
        this.messagesContainer.appendChild(messageElement);
        this.scrollToBottom();
    }

    addSystemMessage(text) {
        const messageElement = document.createElement('div');
        messageElement.className = 'message system';
        messageElement.textContent = `[시스템] ${text}`;
        this.messagesContainer.appendChild(messageElement);
        this.scrollToBottom();
    }

    disconnect() {
        if (this.stompClient) {
            this.stompClient.disconnect();
            this.stompClient = null;
        }
        this.isConnected = false;
        this.updateUI();
    }

    updateUI() {
        this.sendButton.disabled = !this.isConnected;
        this.messageInput.disabled = !this.isConnected;
    }

    scrollToBottom() {
        this.messagesContainer.scrollTop = this.messagesContainer.scrollHeight;
    }
}

// 사용 예시
const chatRoom = new ChatRoom(1); // sessionId = 1
```

---

## 주요 주의사항

### 1. 인증 처리
- **로그인 필수:** WebSocket 연결 전에 HTTP 세션 쿠키가 있어야 합니다.
- **쿠키 자동 포함:** SockJS는 자동으로 쿠키를 포함하므로 별도 설정 불필요합니다.
- **인증 실패 시:** 구독/메시지 전송 시 에러 메시지가 브로드캐스트됩니다.

### 2. 세션 ID 관리
- **세션 ID는 숫자:** `sessionId`는 `Long` 타입이므로 숫자로 전달해야 합니다.
- **구독 시:** `/topic/room/1` (문자열로 전달해도 됨)
- **메시지 전송 시:** `sessionId: 1` 또는 `sessionId: parseInt(sessionId)`

### 3. 연결 상태 관리
- **연결 확인:** 메시지 전송 전에 `stompClient.connected` 체크
- **재연결:** 연결이 끊어지면 재연결 로직 구현 권장
- **페이지 이탈:** `beforeunload` 이벤트에서 `disconnect()` 호출

### 4. 메시지 형식
- **SystemMessage:** `type` 필드가 있음 (`ENTER`, `LEAVE`, `ERROR`)
- **ChatMessage:** `type` 필드가 없음 (일반 채팅)
- **에러 메시지:** `SystemMessage.ERROR`의 `nickname` 필드에 에러 메시지가 들어있음

### 5. 참가자 목록
- **participants는 userId 리스트:** `[123, 456, 789]`
- **사용자 정보 표시:** 필요시 각 userId로 사용자 정보를 조회해야 합니다.
- **실시간 갱신:** 입장/퇴장 메시지마다 `participants` 배열이 업데이트됩니다.

---

## 트러블슈팅

### 문제 1: 연결이 안 됨
**원인:**
- 로그인하지 않음
- 잘못된 엔드포인트
- CORS 문제

**해결:**
```javascript
// 1. 로그인 확인
// 2. 엔드포인트 확인
const socket = new SockJS('ws://localhost:8080/ws/chat'); // 정확한 URL

// 3. 에러 핸들러 확인
stompClient.connect({}, onSuccess, onError);
```

### 문제 2: 구독은 되는데 입장 메시지가 안 옴
**원인:**
- 세션이 DB에 없음
- 인증 정보가 없음

**해결:**
- 세션이 DB에 존재하는지 확인
- 로그인 상태 확인
- 에러 메시지 확인 (`SystemMessage.ERROR`)

### 문제 3: 메시지가 전송되지 않음
**원인:**
- 연결이 끊어짐
- 세션에 참여하지 않음
- 잘못된 메시지 형식

**해결:**
```javascript
// 1. 연결 상태 확인
if (!stompClient || !stompClient.connected) {
    console.error('연결되지 않음');
    return;
}

// 2. 메시지 형식 확인
const message = {
    sessionId: parseInt(sessionId), // 숫자로 변환
    content: content.trim()
};

// 3. 에러 메시지 확인 (서버에서 브로드캐스트됨)
```

### 문제 4: 중복 메시지 수신
**원인:**
- 구독을 여러 번 함
- 컴포넌트가 재렌더링되면서 구독이 중복됨

**해결:**
```javascript
// React 예시
useEffect(() => {
    // cleanup 함수로 이전 구독 해제
    return () => {
        if (stompClientRef.current) {
            // 구독 해제는 disconnect()로 자동 처리됨
            stompClientRef.current.disconnect();
        }
    };
}, [sessionId]);
```

---

## 체크리스트

프론트엔드 개발 시 다음 사항을 확인하세요:

- [ ] SockJS, STOMP 라이브러리 설치/로드
- [ ] 로그인 후 세션 쿠키 확인
- [ ] WebSocket 연결 (`ws://localhost:8080/ws/chat`)
- [ ] STOMP 연결 (`stompClient.connect()`)
- [ ] 세션 방 구독 (`/topic/room/{sessionId}`)
- [ ] 입장 메시지 수신 처리 (`SystemMessage.ENTER`)
- [ ] 참가자 목록 업데이트
- [ ] 메시지 전송 (`/app/chat.send`)
- [ ] 일반 채팅 메시지 수신 처리 (`ChatMessage`)
- [ ] 퇴장 메시지 수신 처리 (`SystemMessage.LEAVE`)
- [ ] 에러 메시지 처리 (`SystemMessage.ERROR`)
- [ ] 연결 해제 처리 (`disconnect()`)
- [ ] 페이지 이탈 시 자동 해제
- [ ] 연결 상태 UI 표시
- [ ] 스크롤 자동 이동

---

## 추가 기능 구현 가이드

### 1. 재연결 로직

```javascript
let reconnectAttempts = 0;
const MAX_RECONNECT_ATTEMPTS = 5;

function connectWithReconnect(sessionId) {
    connectWebSocket(sessionId);
    
    // 연결 실패 시 재시도
    setTimeout(() => {
        if (!stompClient?.connected && reconnectAttempts < MAX_RECONNECT_ATTEMPTS) {
            reconnectAttempts++;
            console.log(`재연결 시도 ${reconnectAttempts}/${MAX_RECONNECT_ATTEMPTS}`);
            connectWithReconnect(sessionId);
        }
    }, 3000);
}
```

### 2. 메시지 타임스탬프 표시

```javascript
function formatTimestamp(timestamp) {
    const date = new Date(timestamp);
    return date.toLocaleTimeString('ko-KR', {
        hour: '2-digit',
        minute: '2-digit'
    });
}

// 메시지 표시 시
<div className="message">
    <span className="timestamp">{formatTimestamp(message.timestamp)}</span>
    <strong>{message.nickname}:</strong> {message.content}
</div>
```

### 3. 읽음 표시 (선택사항)

```javascript
// 메시지 수신 시 읽음 처리
function handleMessage(data) {
    if (!data.type) { // 일반 채팅 메시지
        markAsRead(data.messageId); // 백엔드에 messageId가 있다면
    }
}
```

---

## 백엔드 연동 요약

### 필수 엔드포인트

1. **WebSocket 연결:** `ws://localhost:8080/ws/chat`
2. **구독:** `/topic/room/{sessionId}` (자동 입장)
3. **메시지 전송:** `/app/chat.send`

### 자동 처리되는 것

- ✅ 구독 시 자동 입장 처리
- ✅ 입장 메시지 자동 브로드캐스트
- ✅ 연결 해제 시 자동 퇴장 처리
- ✅ 퇴장 메시지 자동 브로드캐스트

### 명시적으로 해야 하는 것

- ⚠️ WebSocket 연결
- ⚠️ STOMP 연결
- ⚠️ 구독 (`subscribe`)
- ⚠️ 메시지 전송 (`send`)

---

## 참고 자료

- **API 명세서:** `CHAT_API.md` 참조
- **테스트 페이지:** `be/src/main/resources/static/chat-test.html` 참조
- **백엔드 코드:** `be/src/main/java/com/ssafy/a405/backend/controller/chat/ChatController.java`

---

## 문의사항

구현 중 문제가 발생하면:
1. 브라우저 콘솔 확인
2. 네트워크 탭에서 WebSocket 연결 확인
3. 백엔드 로그 확인
4. `CHAT_API.md`의 에러 처리 섹션 참조
