# LiveKit 화상회의 연결 문제 해결 과정

## 📋 목표
여러 사용자가 브라우저에서 LiveKit 기반 화상회의에 참여하는 스터디 서비스 구현

### 구성
- **LiveKit Server**: Docker로 로컬 실행
- **Backend (Spring)**: LiveKit 토큰 발급
- **Frontend**: LiveKit JS SDK로 `room.connect()`

---

## 1️⃣ 최초 증상

### 프론트엔드 증상
```
ConnectionStateChanged: connecting → disconnected
ConnectionError: could not establish pc connection
LiveKit JS SDK에서 room.connect() 실패
```

### 의미
- ✅ WebSocket 기반 시그널링은 성공
- ❌ WebRTC 미디어 연결(PeerConnection) 실패

---

## 2️⃣ 프론트엔드 초기 문제들

### 2.1 LiveKit SDK 로드 문제
**증상:**
- `LiveKit SDK를 로드할 수 없습니다` 에러
- `window.LiveKit`을 찾지 못함

**원인:**
- LiveKit UMD 빌드는 `window.LivekitClient`로 export됨
- 코드에서 `window.LiveKit`을 찾고 있었음

**해결:**
```javascript
// 수정 전
const livekit = window.LiveKit;

// 수정 후
const livekit = window.LivekitClient;
```

### 2.2 ENTER 메시지 타이밍 문제
**증상:**
- 채팅 연결은 성공
- 하지만 화상회의 토큰 발급이 안 됨
- `isParticipating()` 체크 실패

**원인:**
- WebSocket 구독 시 자동 입장 처리와 토큰 발급 시점의 타이밍 불일치
- 프론트엔드가 ENTER 메시지를 받기 전에 토큰 요청 시도

**해결:**
- `ChatController`에 `/app/chat.enter` 엔드포인트 추가
- 프론트엔드에서 명시적으로 ENTER 메시지 전송
- ENTER 메시지 수신 후 화상회의 연결 시도

---

## 3️⃣ 서버 기동 문제

### 3.1 초기 서버 로그 이슈
```
one of key-file or keys must be provided
secret is too short, should be at least 32 characters
```

### 추론
- LiveKit 서버가 정상 기동조차 안 됐을 가능성
- API Key / Secret 설정 문제

### 조치
1. `LIVEKIT_KEYS=key: secret` 형태로 환경변수 설정 (콜론 뒤 공백 필수)
2. secret 길이 32자 이상으로 수정
3. `be/docker-compose.yml`에 기본값 설정:
   ```yaml
   - LIVEKIT_KEYS=${LIVEKIT_API_KEY:-devkey}: ${LIVEKIT_API_SECRET:-devsecret}
   ```

### 결과
- ✅ LiveKit 서버 정상 기동
- ✅ 토큰 발급, 방 생성 로그 확인 가능

---

## 4️⃣ 2차 증상 - 서버는 뜨는데 여전히 연결 실패

### 서버 로그 특징
```
starting RTC session
participant closing (SIGNAL_SOURCE_CLOSE)
removing participant without connection
```

### 프론트 증상 유지
- 여전히 `pc connection` 실패

### 중요한 관찰
- ✅ 방 생성 + 참가자 입장은 됨
- ❌ 하지만 "connection 없이 제거"
- ➡️ **시그널링은 OK, 미디어 연결만 실패**

---

## 5️⃣ 결정적 단서 - ICE Candidate 로그

### LiveKit 서버 로그에 찍힌 ICE 후보
```
udp4 host 172.18.0.4:7882
tcp4 host 172.18.0.4:7881
```

### 깨달음 💡
- `172.18.0.4` = Docker bridge 내부 IP
- 브라우저는 이 IP로 접근 불가

### 즉
- LiveKit이 브라우저에게 "미디어 연결은 172.18.0.4로 와라"라고 안내
- 브라우저는 해당 주소로 갈 수 없음
- ICE 후보 전부 실패 → PeerConnection 실패

---

## 6️⃣ 포트 제한 문제 발견

### 문제 상황
- 교육기관 WiFi: **8000~8999 포트만 개방됨**
- LiveKit 기본 포트: 7880, 7881, 7882 → **차단됨** ❌

### 조치
포트를 8000~8999 범위로 변경:
- `7880 → 8880` (HTTP/WebSocket signaling)
- `7881 → 8881` (ICE over TCP)
- `7882 → 8882` (ICE UDP - WebRTC)

### 수정 파일
1. `be/livekit.yaml`: 포트 설정 변경
2. `be/docker-compose.yml`: 포트 매핑 변경
3. `be/src/main/resources/application.yml`: URL 변경 (`http://localhost:8880`)
4. `docker-compose.yml`: 배포용 포트 매핑 변경

---

## 7️⃣ YAML 문법 오류

### 증상
```
Scalar 값이 필요합니다
```

### 원인
`be/livekit.yaml`의 `keys:` 섹션에 값이 없음:
```yaml
keys:
# 주석만 있고 값이 없음
```

### 해결
```yaml
keys:
  devkey: devsecretdevsecretdevsecretdevsecret12
```

또는 환경변수로 주입하는 경우 섹션 자체를 주석 처리

---

## 8️⃣ 근본 원인 정리

### 정확한 원인
LiveKit이 브라우저에게 **"접근 불가능한 IP(도커 내부 IP)"**를 ICE candidate로 광고(advertise)하고 있었다.

- LiveKit은 WebRTC를 위해 "내 주소는 여기야"라고 광고함
- Docker 환경에서는 자동 추론 시 컨테이너 IP를 선택하는 경우가 많음
- 이 IP는 브라우저 기준에서 invalid

---

## 9️⃣ 검토했던 다른 가설들 (하지만 본질은 같았음)

### 9.1 STUN 서버 문제?
- STUN은 NAT 환경에서 공인 IP 탐색용
- 하지만 candidate 자체가 잘못 광고되면 STUN 있어도 의미 없음

### 9.2 포트 문제?
- UDP/TCP 포트가 안 열렸을 가능성
- 실제로 교육기관 Wi-Fi는 8000~8999만 허용
- 잠재적 리스크는 맞지만, 이번 문제의 직접 원인은 아님

### 9.3 use_external_ip 옵션?
- 자동 외부 IP 추론
- Docker + 로컬 환경에서는 신뢰하기 어려움

### ➡️ 전부 결국 **"ICE candidate가 올바른 주소인가?"**라는 같은 문제를 다른 각도에서 본 것

---

## 🔟 최종 해결 방법

### 조치
LiveKit 실행 시 광고할 IP를 명시적으로 지정:

```yaml
# be/docker-compose.yml
livekit:
  command: ["--config", "/etc/livekit.yaml", "--node-ip", "127.0.0.1"]
```

### 배포 환경별 설정
- **같은 PC 로컬 테스트** → `127.0.0.1`
- **같은 Wi-Fi 다른 기기** → `192.168.x.x` (로컬 네트워크 IP)
- **EC2 배포** → 퍼블릭 IP 또는 도메인에 매핑된 IP

### 결과
- ✅ ICE candidate가 더 이상 `172.18.x.x`가 아님
- ✅ 브라우저가 실제 접근 가능한 IP로 미디어 연결 시도
- ✅ WebRTC PeerConnection 성공
- ✅ 화상회의 정상 연결 🎉

---

## 1️⃣1️⃣ 최종 한 줄 결론

> **LiveKit 서버는 정상 작동하고 있었지만, Docker 환경에서 컨테이너 내부 IP를 ICE candidate로 광고해 브라우저가 미디어 연결을 할 수 없었다. 광고 IP를 명시적으로 지정하자 문제는 즉시 해결됐다.**

---

## 1️⃣2️⃣ 이 경험에서 얻은 교훈

### 1. 시그널링 vs 미디어 분리
- LiveKit/WebRTC 문제는 **"시그널링 vs 미디어"**를 반드시 분리해서 봐야 한다
- `pc connection failed` = 대부분 ICE / 네트워크 / 후보 주소 문제

### 2. Docker + WebRTC 조합
- **"광고되는 IP가 뭔지"**를 무조건 로그로 확인
- Docker 환경에서는 자동 IP 추론이 잘못될 수 있음

### 3. STUN/TURN의 역할
- STUN/TURN은 **"후속 수단"**이지, 잘못된 candidate를 고쳐주진 않는다
- 잘못된 candidate를 광고하면 STUN이 있어도 소용없음

### 4. 포트 제한 환경
- 방화벽/네트워크 정책 확인이 중요
- 포트 범위 제한이 있을 수 있음

### 5. 단계별 디버깅
- 서버 기동 → 시그널링 연결 → 미디어 연결 순서로 확인
- 각 단계별 로그를 꼼꼼히 확인

---

## 📝 해결 과정 타임라인

1. **프론트엔드 SDK 로드 문제** → `window.LivekitClient`로 수정
2. **ENTER 메시지 타이밍 문제** → 명시적 ENTER 엔드포인트 추가
3. **서버 기동 실패** → `LIVEKIT_KEYS` 형식 및 secret 길이 수정
4. **WebRTC 연결 실패** → ICE candidate 로그 확인
5. **포트 제한 발견** → 8000~8999 범위로 포트 변경
6. **YAML 문법 오류** → `keys:` 섹션 값 추가
7. **최종 해결** → `--node-ip 127.0.0.1` 명시적 설정

---

## 🔜 다음 단계 (향후 개선)

### 배포 환경에서의 정석 구성
- 퍼블릭 IP 또는 도메인 설정
- TURN 서버 구성 (NAT 환경 대응)
- HTTPS/WSS 설정

### TURN 서버가 필요한 경우
- Symmetric NAT 환경
- 엄격한 방화벽 정책
- 모바일 네트워크

### LiveKit vs OpenVidu 선택 기준
- LiveKit: 더 가볍고 현대적, 클라우드 네이티브
- OpenVidu: 더 단순한 설정, 공식 Docker Compose 제공

---

**작성일:** 2026-01-30  
**버전:** 1.0  
**상태:** 문제 해결 완료 ✅
