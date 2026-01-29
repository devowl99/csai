# STOMP 채팅 사용 가이드

## 📦 구현 완료 목록

✅ **Phase 1: 준비 및 설정**
- `sockjs-client`, `stompjs`, `@types/sockjs-client`, `@types/stompjs` 설치 완료
- TypeScript 타입 정의 생성 완료 (`src/types/chat.ts`)
- 메시지 타입 인터페이스 정의 완료

✅ **Phase 2: 서비스 레이어**
- `chatService.ts` 생성 완료
- STOMP 연결/구독/전송/해제 로직 완료

✅ **Phase 3: Context 레이어**
- `ChatContext.tsx` 생성 완료
- 메시지/참가자/연결 상태 관리 완료
- `useChat` Hook 완료

✅ **Phase 4: UI 컴포넌트**
- `StompChat.tsx` 생성 완료
- SystemMessage 렌더링 완료

✅ **Phase 5: 통합**
- `App.tsx`에 ChatProvider 추가 완료
- TypeScript 에러 수정 완료

---

## 🚀 사용 방법

### 1. 기본 사용법

#### Option A: StompChat 컴포넌트 사용 (권장)

```tsx
import { StompChat } from "@/app/components/StompChat";

function MyPage() {
  const [isChatOpen, setIsChatOpen] = useState(false);
  const sessionId = 1; // 세션 ID

  return (
    <div>
      <button onClick={() => setIsChatOpen(true)}>
        채팅 열기
      </button>

      {isChatOpen && (
        <div className="fixed right-0 top-0 bottom-0 w-80 z-50">
          <StompChat 
            sessionId={sessionId}
            onClose={() => setIsChatOpen(false)}
          />
        </div>
      )}
    </div>
  );
}
```

#### Option B: useChat Hook 직접 사용

```tsx
import { useChat } from "@/app/contexts/ChatContext";

function MyCustomChat() {
  const { 
    messages, 
    participants, 
    isConnected, 
    sendMessage, 
    connect 
  } = useChat();

  useEffect(() => {
    connect(1); // 세션 ID 1에 연결
  }, []);

  return (
    <div>
      <div>연결 상태: {isConnected ? "연결됨" : "연결 안 됨"}</div>
      <div>참가자: {participants.length}명</div>
      
      {messages.map((msg, i) => (
        <div key={i}>{/* 메시지 렌더링 */}</div>
      ))}
      
      <button onClick={() => sendMessage("안녕하세요!")}>
        전송
      </button>
    </div>
  );
}
```

---

### 2. InterviewRoomPage에 통합하기

현재 `InterviewRoomPage`는 WebRTC 채팅(`InterviewChat`)을 사용하고 있습니다.
STOMP 채팅으로 교체하려면:

```tsx
// InterviewRoomPage.tsx

// 기존 import
// import { InterviewChat } from "@/app/components/InterviewChat";

// 새 import
import { StompChat } from "@/app/components/StompChat";

// 컴포넌트에서 교체
{isChatOpen && (
  <div className="w-80 border-l border-gray-700 flex flex-col absolute right-0 top-0 bottom-20 z-30 bg-gray-800">
    {/* 기존 */}
    {/* <InterviewChat onClose={handleToggleChat} participants={participants} /> */}
    
    {/* 새로운 STOMP 채팅 */}
    <StompChat 
      sessionId={selectedGroupId || 1} 
      onClose={handleToggleChat} 
    />
  </div>
)}
```

---

### 3. 하이브리드 방식 (둘 다 사용)

```tsx
// 두 채팅을 동시에 사용
const [chatType, setChatType] = useState<'webrtc' | 'stomp'>('stomp');

{isChatOpen && (
  <div className="w-80 ...">
    {/* 채팅 타입 스위치 */}
    <div className="flex gap-2 p-2">
      <button onClick={() => setChatType('webrtc')}>
        WebRTC
      </button>
      <button onClick={() => setChatType('stomp')}>
        STOMP
      </button>
    </div>

    {/* 선택된 채팅 표시 */}
    {chatType === 'webrtc' ? (
      <InterviewChat onClose={handleToggleChat} participants={participants} />
    ) : (
      <StompChat sessionId={selectedGroupId || 1} onClose={handleToggleChat} />
    )}
  </div>
)}
```

---

## 🔧 커스터마이징

### 1. 서버 URL 변경

```typescript
// chatService.ts를 수정하거나, 새 인스턴스 생성
import { ChatService } from '@/services/chatService';

const customChatService = new ChatService({
  baseUrl: 'https://your-domain.com'
});
```

### 2. 메시지 형식 커스터마이징

```typescript
// StompChat.tsx에서 renderSystemMessage 수정
const renderSystemMessage = (msg: SystemMessage) => {
  // 원하는 대로 커스터마이징
  return <div>커스텀 시스템 메시지</div>;
};
```

### 3. 스타일 변경

```tsx
// StompChat.tsx의 className 수정
<Card className="h-full flex flex-col bg-gray-800 ...">
  {/* 원하는 스타일로 변경 */}
</Card>
```

---

## 🧪 테스트 방법

### 백엔드 서버 확인

```bash
# 1. 백엔드가 실행 중인지 확인
netstat -ano | findstr :8080

# 2. WebSocket 엔드포인트 테스트 (브라우저 콘솔에서)
const socket = new WebSocket('ws://localhost:8080/ws/chat');
socket.onopen = () => console.log('✅ 연결 성공!');
socket.onerror = () => console.log('❌ 연결 실패');
```

### 프론트엔드 테스트

```bash
# 개발 서버 실행
cd fe
npm run dev
```

**테스트 시나리오:**

1. **입장 테스트**
   - 페이지 로딩 → 자동으로 세션 연결
   - 콘솔에 `[ChatService] Connected` 메시지 확인
   - 입장 메시지 표시 확인

2. **메시지 전송 테스트**
   - 메시지 입력 후 전송
   - 본인 메시지가 파란색으로 표시되는지 확인
   - 다른 탭/브라우저에서도 메시지 수신되는지 확인

3. **4명 제한 테스트**
   - 4개 브라우저 탭에서 동시 접속
   - 5번째 탭에서 입장 시도 시 에러 메시지 확인

4. **퇴장 테스트**
   - 탭 닫기 또는 disconnect 호출
   - 다른 참가자에게 퇴장 메시지 전달되는지 확인

---

## 🐛 트러블슈팅

### 문제 1: 연결이 안 됨

**증상:**
```
[ChatService] Connection error: ...
```

**해결:**
1. 백엔드가 실행 중인지 확인
2. `/ws/chat` 엔드포인트가 구현되어 있는지 확인
3. CORS 설정 확인
4. 로그인 상태 확인 (HTTP Session 필요)

### 문제 2: 메시지가 전송되지 않음

**증상:**
- 버튼 클릭 시 아무 반응 없음

**해결:**
1. 콘솔에서 에러 확인
2. `isConnected` 상태 확인
3. 세션 ID 확인
4. 네트워크 탭에서 WebSocket 프레임 확인

### 문제 3: TypeScript 에러

**증상:**
```
Cannot find module 'sockjs-client'
```

**해결:**
```bash
npm install --save-dev @types/sockjs-client
```

---

## 📝 API 참조

### chatService

```typescript
// 연결
await chatService.connect(sessionId);

// 메시지 전송
chatService.sendMessage("안녕하세요");

// 연결 해제
chatService.disconnect();

// 콜백 설정
chatService.onMessage((msg) => console.log(msg));
chatService.onError((err) => console.error(err));
chatService.onConnectionChange((connected) => console.log(connected));
```

### useChat Hook

```typescript
const {
  messages,        // Message[] - 모든 메시지
  participants,    // number[] - 참가자 userId 리스트
  isConnected,     // boolean - 연결 상태
  sendMessage,     // (content: string) => void
  connect,         // (sessionId: number) => Promise<void>
  disconnect,      // () => void
} = useChat();
```

---

## 📚 관련 파일

### 새로 생성된 파일
- [`src/types/chat.ts`](../src/types/chat.ts) - 타입 정의
- [`src/services/chatService.ts`](../src/services/chatService.ts) - STOMP 서비스
- [`src/app/contexts/ChatContext.tsx`](../src/app/contexts/ChatContext.tsx) - Context
- [`src/app/components/StompChat.tsx`](../src/app/components/StompChat.tsx) - UI 컴포넌트

### 수정된 파일
- [`src/app/App.tsx`](../src/app/App.tsx) - ChatProvider 추가

### 참고 문서
- [CHAT_API.md](../../CHAT_API.md) - 백엔드 API 스펙
- [FRONTEND_CHAT_GUIDE.md](../../FRONTEND_CHAT_GUIDE.md) - 구현 가이드

---

## ✅ 다음 단계

1. **백엔드 연동 테스트**
   - 백엔드 서버 실행 후 실제 연결 테스트
   - 여러 사용자 동시 접속 테스트

2. **UI 개선** (선택사항)
   - 사용자 프로필 이미지 추가
   - 메시지 타임스탬프 포맷 개선
   - 읽음 표시 기능

3. **기능 확장** (선택사항)
   - 채팅 히스토리 로드
   - 파일 전송
   - 이모지/반응

---

**구현 완료!** 🎉

이제 STOMP 기반 실시간 채팅을 사용할 수 있습니다!
