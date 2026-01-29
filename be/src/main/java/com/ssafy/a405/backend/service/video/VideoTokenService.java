package com.ssafy.a405.backend.service.video;

import com.ssafy.a405.backend.dto.response.video.VideoTokenResponse;
import com.ssafy.a405.backend.repository.UserRepository;
import com.ssafy.a405.backend.service.chat.ChatRoomService;
import io.livekit.server.AccessToken;
import io.livekit.server.RoomJoin;
import io.livekit.server.RoomName;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;


@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class VideoTokenService {

    @Value("${livekit.server.url}")
    private String livekitServerUrl;

    @Value("${livekit.server.api-key}")
    private String livekitApiKey;

    @Value("${livekit.server.api-secret}")
    private String livekitApiSecret;

    private final ChatRoomService chatRoomService;
    private final UserRepository userRepository;

    // 토큰 만료 시간: 2시간
    private static final int TOKEN_EXPIRATION_HOURS = 2;

    /**
     * LiveKit Access Token 생성
     * 
     * @param sessionId 세션 ID
     * @param userId 사용자 ID (인증된 사용자)
     * @return VideoTokenResponse (token, url, roomName)
     * @throws IllegalArgumentException 세션을 찾을 수 없거나, 참여하지 않은 경우
     */
    public VideoTokenResponse generateToken(Long sessionId, Long userId) {
        // 1. 사용자 존재 확인
        if (!userRepository.existsById(userId)) {
            throw new IllegalArgumentException("사용자를 찾을 수 없습니다.");
        }

        // 2. 세션 참여 여부 검증 (채팅과 동일한 세션 사용)
        if (!chatRoomService.isParticipating(sessionId, userId)) {
            throw new IllegalArgumentException("세션에 참여하지 않았습니다. 먼저 채팅방에 입장해주세요.");
        }

        // 3. LiveKit Access Token 생성
        try {
            // Room 이름은 세션 ID를 문자열로 변환
            String roomName = String.valueOf(sessionId);
            
            // 사용자 ID를 문자열로 변환 (LiveKit의 identity로 사용)
            String identity = String.valueOf(userId);

            // AccessToken 생성
            AccessToken token = new AccessToken(livekitApiKey, livekitApiSecret);
            token.setIdentity(identity);
            token.setName(identity); // 사용자 이름 (필요시 nickname으로 변경 가능)
            
            // 토큰 만료 시간 설정 (2시간 = 2 * 60 * 60 * 1000 ms)
            long ttlMillis = TOKEN_EXPIRATION_HOURS * 60L * 60L * 1000L;
            token.setTtl(ttlMillis);

            // Room 권한 설정 (문서에 따르면 addGrants 사용)
            token.addGrants(new RoomJoin(true), new RoomName(roomName));

            // 토큰 문자열 생성
            String tokenString = token.toJwt();

            // WebSocket URL 생성 (LiveKit 서버 URL을 WebSocket 프로토콜로 변환)
            String wsUrl = livekitServerUrl.replace("http://", "ws://").replace("https://", "wss://");

            log.info("LiveKit 토큰 생성 완료: sessionId={}, userId={}, roomName={}", 
                    sessionId, userId, roomName);

            return VideoTokenResponse.of(tokenString, wsUrl, roomName);

        } catch (Exception e) {
            log.error("LiveKit 토큰 생성 실패: sessionId={}, userId={}", sessionId, userId, e);
            throw new IllegalArgumentException("토큰 생성 중 오류가 발생했습니다: " + e.getMessage());
        }
    }
}
