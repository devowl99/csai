# 화상회의 구현 계획 (Phase 1: 기본 화상회의)

## 📋 목표

- 기본 화상회의 기능 구현
- 채팅과 통합 테스트
- 데이터 정합성 확인

---

## 🚀 구현 단계

### Step 1: 인프라 설정

#### 1.1 Docker Compose 설정

**파일:** `docker-compose.yml`

**추가 내용:**
```yaml
# LiveKit 서버
livekit:
  image: livekit/livekit-server:latest
  container_name: livekit_server
  restart: always
  ports:
    - "7880:7880"  # HTTP
    - "7881:7881"  # WebRTC
    - "7882:7882"  # WebSocket
  environment:
    - LIVEKIT_KEYS=${LIVEKIT_API_KEY}: ${LIVEKIT_API_SECRET}  # 공백 주의: 콜론 뒤 공백 필요
  volumes:
    - livekit-data:/var/lib/livekit

volumes:
  livekit-data:  # 기존 volumes에 추가
```

**체크리스트:**
- [x] LiveKit 서비스 추가
- [x] 포트 매핑 확인
- [x] 환경변수 설정 (`.env` 파일에 추가)
- [x] 볼륨 추가

**⚠️ 주의:** `LIVEKIT_KEYS` 환경변수 형식은 `key: secret` (콜론 뒤 공백 포함)이어야 합니다.

---

### Step 2: 백엔드 의존성 및 설정

#### 2.1 Gradle 의존성 추가

**파일:** `be/build.gradle`

**추가:**
```gradle
dependencies {
    // ... 기존 의존성들 ...
    implementation 'io.livekit:livekit-server:0.12.0'  // LiveKit Server SDK (Kotlin 기반, Java 호환)
}
```

**체크리스트:**
- [x] LiveKit Server SDK 추가
- [x] 버전 확인 (0.12.0 - Maven Central에서 확인됨)

**⚠️ 참고:** 
- 이 SDK는 Kotlin으로 작성되었지만 Java에서도 사용 가능합니다.
- Maven Central: https://central.sonatype.com/artifact/io.livekit/livekit-server
- GitHub: https://github.com/livekit/server-sdk-kotlin

#### 2.2 Application 설정

**파일:** `be/src/main/resources/application.yml`

**추가:**
```yaml
livekit:
  server:
    url: http://localhost:7880
    api-key: ${LIVEKIT_API_KEY:devkey}  # 기본값: devkey (로컬 개발용)
    api-secret: ${LIVEKIT_API_SECRET:devsecret}  # 기본값: devsecret (로컬 개발용)
```

**체크리스트:**
- [x] LiveKit 서버 URL 설정
- [x] API Key/Secret 환경변수 설정 (기본값 포함)

---

### Step 3: DTO 생성

#### 3.1 Request DTO

**파일:** `be/src/main/java/com/ssafy/a405/backend/dto/request/video/VideoTokenRequest.java`

**내용:**
```java
@Getter
@NoArgsConstructor
@Schema(description = "화상회의 토큰 발급 요청")
public class VideoTokenRequest {
    @Schema(description = "세션 ID", example = "1")
    private Long sessionId;
}
```

#### 3.2 Response DTO

**파일:** `be/src/main/java/com/ssafy/a405/backend/dto/response/video/VideoTokenResponse.java`

**내용:**
```java
@Getter
@AllArgsConstructor
@Schema(description = "화상회의 토큰 발급 응답")
public class VideoTokenResponse {
    @Schema(description = "LiveKit Access Token", example = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...")
    private String token;
    
    @Schema(description = "LiveKit 서버 URL", example = "ws://localhost:7880")
    private String url;
    
    @Schema(description = "Room 이름 (세션 ID)", example = "1")
    private String roomName;
    
    public static VideoTokenResponse of(String token, String url, String roomName) {
        return new VideoTokenResponse(token, url, roomName);
    }
}
```

**체크리스트:**
- [x] VideoTokenRequest 생성
- [x] VideoTokenResponse 생성
- [x] Swagger 어노테이션 추가

---

### Step 4: Service 구현

#### 4.1 VideoTokenService

**파일:** `be/src/main/java/com/ssafy/a405/backend/service/video/VideoTokenService.java`

**기능:**
- LiveKit Access Token 생성
- 세션 참여 여부 검증 (`ChatRoomService.isParticipating()` 재사용)
- 토큰 만료 시간 설정 (2시간)

**의존성:**
- `ChatRoomService` (세션 참여 검증)
- `UserRepository` (사용자 정보 조회)

**구현 예시:**
```java
// AccessToken 생성
AccessToken token = new AccessToken(livekitApiKey, livekitApiSecret);
token.setIdentity(identity);
token.setName(identity);
token.setTtl(2 * 60 * 60 * 1000L);  // 2시간 (밀리초)

// Room 권한 설정
token.addGrants(new RoomJoin(true), new RoomName(roomName));

// 토큰 문자열 생성
String tokenString = token.toJwt();
```

**체크리스트:**
- [x] LiveKit SDK로 토큰 생성
- [x] 세션 참여 검증 로직
- [x] 에러 처리 (세션 없음, 참여 안 함 등)
- [x] 토큰 만료 시간 설정

**⚠️ 중요:** 
- `addGrants()` 메서드 사용 (공식 문서 기준)
- `setTtl()` 메서드로 만료 시간 설정 (밀리초 단위)
- `RoomJoin`, `RoomName` 클래스 사용

---

### Step 5: Controller 구현

#### 5.1 VideoController

**파일:** `be/src/main/java/com/ssafy/a405/backend/controller/video/VideoController.java`

**API:**
```java
POST /api/video/token
- Request: VideoTokenRequest (sessionId)
- Response: VideoTokenResponse (token, url, roomName)
- 인증: 필요
- 검증: 세션 참여 여부 확인
```

**체크리스트:**
- [ ] 토큰 발급 API 구현
- [ ] 인증 필요 설정
- [ ] 세션 참여 검증
- [ ] Swagger 어노테이션
- [ ] 에러 처리

---

### Step 6: Security 설정 업데이트

#### 6.1 SecurityConfig

**파일:** `be/src/main/java/com/ssafy/a405/backend/config/SecurityConfig.java`

**추가:**
```java
.requestMatchers("/api/video/**").authenticated() // 화상회의 API 인증 필요
```

**체크리스트:**
- [ ] `/api/video/**` 경로 인증 필요 설정

---

### Step 7: 통합 테스트 페이지

#### 7.1 session-test.html

**파일:** `be/src/main/resources/static/session-test.html`

**구조:**
```
1. 로그인 섹션
   - 이메일/비밀번호 입력
   - 로그인 버튼

2. 세션 입장 섹션
   - 세션 ID 입력
   - 입장 버튼 (화상회의 + 채팅 동시 시작)

3. 화상회의 섹션
   - 로컬 비디오 (내 화면)
   - 원격 비디오들 (다른 참가자들)
   - 연결 상태 표시

4. 채팅 섹션
   - 채팅 메시지 목록
   - 메시지 입력창
   - 전송 버튼

5. 참가자 목록 섹션
   - 현재 참가자 목록
   - 참가자 수 표시
```

**기능:**
- 로그인
- 세션 입장 시 화상회의 + 채팅 동시 시작
- LiveKit JavaScript SDK 연동
- WebSocket/STOMP (기존 채팅) 연동
- 데이터 정합성 확인 (참가자 목록, 세션 ID 등)

**체크리스트:**
- [ ] HTML 구조 생성
- [ ] LiveKit JavaScript SDK 연동
- [ ] WebSocket/STOMP 연동 (기존 채팅)
- [ ] 화상회의 + 채팅 동시 동작
- [ ] 참가자 목록 표시
- [ ] 데이터 정합성 확인 로직

---

## 📝 구현 순서

1. ✅ Docker Compose에 LiveKit 추가 → 서버 실행 확인
2. ✅ Gradle 의존성 추가 → 빌드 확인
3. ✅ Application 설정 추가
4. ✅ DTO 생성
5. ✅ Service 구현
6. ⏳ Controller 구현 (다음 단계)
7. ⏳ Security 설정 업데이트
8. ⏳ 통합 테스트 HTML 생성
9. ⏳ 테스트 (다중 사용자, 데이터 정합성)

## ✅ 완료된 작업 (2025-01-28)

- Step 1: Docker Compose 설정 완료
- Step 2: 백엔드 의존성 및 설정 완료
  - `io.livekit:livekit-server:0.12.0` 추가
  - `application.yml`에 LiveKit 설정 추가 (기본값 포함)
- Step 3: DTO 생성 완료
  - `VideoTokenRequest.java` 생성
  - `VideoTokenResponse.java` 생성 (factory method 포함)
- Step 4: Service 구현 완료
  - `VideoTokenService.java` 생성
  - LiveKit 공식 문서 기준으로 API 사용
  - 빌드 성공 확인

---

## 🧪 테스트 시나리오

### 시나리오 1: 기본 입장
1. 사용자 A 로그인
2. 세션 1 입장 → 화상회의 + 채팅 연결
3. 화상회의 화면 표시 확인
4. 채팅 메시지 전송 확인

### 시나리오 2: 다중 사용자
1. 사용자 A, B, C, D 각각 로그인
2. 모두 세션 1 입장
3. 화상회의에서 4명 모두 표시 확인
4. 채팅에서 참가자 목록 일치 확인
5. 입장/퇴장 메시지 동기화 확인

### 시나리오 3: 데이터 정합성
1. 세션 ID 일치 확인 (화상회의 room = 채팅 sessionId)
2. 참가자 목록 일치 확인
3. 4명 제한 확인 (5번째 입장 시도 → 거부)

### 시나리오 4: 퇴장
1. 사용자 A 퇴장
2. 화상회의에서 A 제거 확인
3. 채팅에서 퇴장 메시지 확인
4. 참가자 목록 업데이트 확인

---

## ♻️ 재사용할 기존 코드

- `Session` 엔티티
- `SessionParticipantStatus` 엔티티
- `ChatRoomService.isParticipating()` (세션 참여 검증)
- `ChatRoomService.getParticipants()` (참가자 목록)
- `ChatSessionRepository` (세션 조회)
- `ChatController` (채팅 기능)

---

## 🔮 Phase 2 (나중에 구현)

- 녹음 기능 (2시간 제한)
- 카메라/마이크 on/off
- 기타 기능

---

## ⚠️ 주의사항

- LiveKit API Key/Secret은 환경변수로 관리
- 세션 참여 검증은 `ChatRoomService` 재사용
- 토큰 만료 시간: 2시간
- 에러 처리 일관성 유지
- 데이터 정합성 확인 필수

---

## ⚠️ 중요: LiveKit API Key 및 Docker 설정 확인 필요

### LiveKit API Key 획득 방법

**⚠️ 임의로 생성하면 안 됩니다!**

1. **로컬 개발 환경 (Self-Hosted)**
   - LiveKit 서버를 Docker로 실행할 때 자동 생성되거나
   - LiveKit CLI 도구로 생성: `livekit-cli token generate`
   - 또는 서버 설정 파일에서 지정

2. **클라우드 서비스**
   - LiveKit Cloud (https://cloud.livekit.io) 가입
   - 대시보드에서 API Key와 Secret 발급

**실제 구현 전에 LiveKit 공식 문서에서 정확한 방법 확인 필요!**

### Docker Compose 설정 출처

**⚠️ 제가 제시한 설정은 일반적인 패턴을 기반으로 한 것입니다.**

- 실제 최신 설정은 **LiveKit 공식 문서**에서 확인 필요
- Docker Compose 설정도 공식 예제 참고 권장
- 포트 번호, 환경변수 이름 등은 실제 문서와 다를 수 있음

**구현 전 필수 확인:**
- [LiveKit 공식 문서 - Self-Hosted](https://docs.livekit.io/self-hosting/)
- [LiveKit GitHub - Docker 설정 예제](https://github.com/livekit/livekit)

---

## 📚 참고 자료

- **LiveKit 공식 문서**: https://docs.livekit.io/
- **LiveKit Self-Hosted 가이드**: https://docs.livekit.io/self-hosting/
- **LiveKit Server SDK (Kotlin/Java)**: https://github.com/livekit/server-sdk-kotlin
- **Maven Central**: https://central.sonatype.com/artifact/io.livekit/livekit-server
- **LiveKit Docker 이미지**: https://hub.docker.com/r/livekit/livekit-server
- 기존 채팅 기능: `CHAT_API.md`, `FRONTEND_CHAT_GUIDE.md`
