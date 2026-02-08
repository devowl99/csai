package com.ssafy.a405.backend.controller.chat;

import com.ssafy.a405.backend.domain.entity.Session;
import com.ssafy.a405.backend.domain.entity.User;
import com.ssafy.a405.backend.dto.request.chat.ChatMessage;
import com.ssafy.a405.backend.dto.response.chat.SystemMessage;
import com.ssafy.a405.backend.repository.UserRepository;
import com.ssafy.a405.backend.repository.VideoSessionRepository;
import com.ssafy.a405.backend.service.chat.ChatRoomService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.event.EventListener;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.handler.annotation.SendTo;
import org.springframework.messaging.simp.SimpMessageHeaderAccessor;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Controller;
import org.springframework.web.socket.messaging.SessionConnectedEvent;
import org.springframework.web.socket.messaging.SessionDisconnectEvent;
import org.springframework.web.socket.messaging.SessionSubscribeEvent;

import java.util.List;
import java.util.Map;
import java.util.Optional;

@Slf4j
@Controller
@RequiredArgsConstructor
public class ChatController {

    private final ChatRoomService chatRoomService;
    private final UserRepository userRepository;
    private final VideoSessionRepository videoSessionRepository;
    private final SimpMessagingTemplate messagingTemplate;

    // WebSocket 구독 시 입장 처리
    // 클라이언트가 /topic/room/{sessionId}를 구독할 때 호출됨
    @EventListener
    public void handleWebSocketSubscribeListener(SessionSubscribeEvent event) {
        SimpMessageHeaderAccessor headerAccessor = SimpMessageHeaderAccessor.wrap(event.getMessage());
        String destination = headerAccessor.getDestination();
        
        // /topic/room/{sessionId} 형식에서 sessionId 추출
        if (destination == null || !destination.startsWith("/topic/room/")) {
            return;
        }
        
        String sessionIdStr = destination.replace("/topic/room/", "");
        if (sessionIdStr == null || sessionIdStr.isBlank()) {
            log.warn("WebSocket 구독 시 sessionId가 없습니다.");
            return;
        }

        try {
            Long sessionIdLong = Long.parseLong(sessionIdStr);
            
            // 인증 정보 가져오기 (WebSocket 세션에서)
            Authentication authentication = (Authentication) headerAccessor.getUser();
            
            if (authentication == null || !authentication.isAuthenticated()) {
                log.warn("인증되지 않은 사용자의 WebSocket 구독 시도");
                SystemMessage errorMessage = SystemMessage.error(sessionIdLong, "인증이 필요합니다.");
                messagingTemplate.convertAndSend("/topic/room/" + sessionIdLong, errorMessage);
                return;
            }

            String email = authentication.getName();
            Optional<User> userOptional = userRepository.findByEmailAndDeletedAtIsNull(email);
            
            if (userOptional.isEmpty()) {
                log.warn("사용자를 찾을 수 없습니다: {}", email);
                SystemMessage errorMessage = SystemMessage.error(sessionIdLong, "사용자를 찾을 수 없습니다.");
                messagingTemplate.convertAndSend("/topic/room/" + sessionIdLong, errorMessage);
                return;
            }

            User user = userOptional.get();
            
            // 세션 속성에 sessionId 저장 (퇴장 시 사용)
            headerAccessor.getSessionAttributes().put("sessionId", sessionIdStr);
            
            // 1. 이미 같은 방에 참여 중이면 무시 (재구독)
            if (chatRoomService.isParticipating(sessionIdLong, user.getId())) {
                return;
            }
            
            // 2. 다른 방에 참여 중이면 자동 퇴장
            Long currentSessionId = chatRoomService.getCurrentSessionId(user.getId());
            if (currentSessionId != null && !currentSessionId.equals(sessionIdLong)) {
                // 이전 방에서 퇴장
                Map<Long, String> participants = chatRoomService.leaveRoom(currentSessionId, user.getId());
                SystemMessage leaveMessage = SystemMessage.leave(
                    currentSessionId, user.getId(), user.getNickname(), participants
                );
                messagingTemplate.convertAndSend("/topic/room/" + currentSessionId, leaveMessage);
            }
            
            // 3. 새 방 입장 처리 (DB 저장 + 참가자 목록 반환)
            Map<Long, String> participants = chatRoomService.joinRoom(sessionIdLong, user.getId());
            
            // 입장 메시지 브로드캐스트
            SystemMessage enterMessage = SystemMessage.enter(
                sessionIdLong,
                user.getId(),
                user.getNickname(),
                participants
            );
            
            messagingTemplate.convertAndSend("/topic/room/" + sessionIdLong, enterMessage);
            
        } catch (NumberFormatException e) {
            log.error("잘못된 sessionId 형식: {}", sessionIdStr);
            try {
                Long sessionIdLong = Long.parseLong(sessionIdStr);
                SystemMessage errorMessage = SystemMessage.error(sessionIdLong, "잘못된 세션 ID 형식입니다.");
                messagingTemplate.convertAndSend("/topic/room/" + sessionIdLong, errorMessage);
            } catch (Exception ignored) {}
        } catch (IllegalArgumentException e) {
            log.error("입장 처리 실패: {}", e.getMessage());
            try {
                Long sessionIdLong = Long.parseLong(sessionIdStr);
                SystemMessage errorMessage = SystemMessage.error(sessionIdLong, e.getMessage());
                messagingTemplate.convertAndSend("/topic/room/" + sessionIdLong, errorMessage);
            } catch (Exception ignored) {}
        } catch (Exception e) {
            log.error("WebSocket 구독 처리 중 오류 발생", e);
            try {
                Long sessionIdLong = Long.parseLong(sessionIdStr);
                SystemMessage errorMessage = SystemMessage.error(sessionIdLong, "입장 처리 중 오류가 발생했습니다.");
                messagingTemplate.convertAndSend("/topic/room/" + sessionIdLong, errorMessage);
            } catch (Exception ignored) {}
        }
    }

    // WebSocket 연결 해제 시 퇴장 처리
    @EventListener
    public void handleWebSocketDisconnectListener(SessionDisconnectEvent event) {
        SimpMessageHeaderAccessor headerAccessor = SimpMessageHeaderAccessor.wrap(event.getMessage());
        String sessionId = headerAccessor.getFirstNativeHeader("sessionId");
        
        // 헤더에 없으면 세션 속성에서 가져오기
        if (sessionId == null || sessionId.isBlank()) {
            Object sessionIdObj = headerAccessor.getSessionAttributes().get("sessionId");
            if (sessionIdObj != null) {
                sessionId = sessionIdObj.toString();
            }
        }
        
        if (sessionId == null || sessionId.isBlank()) {
            log.warn("WebSocket 해제 시 sessionId를 찾을 수 없습니다.");
            return;
        }

        try {
            Long sessionIdLong = Long.parseLong(sessionId);
            
            // 인증 정보 가져오기 (WebSocket 세션에서만)
            Authentication authentication = (Authentication) headerAccessor.getUser();
            
            if (authentication == null || !authentication.isAuthenticated()) {
                log.warn("인증되지 않은 사용자의 WebSocket 해제 시도");
                return;
            }

            String email = authentication.getName();
            Optional<User> userOptional = userRepository.findByEmailAndDeletedAtIsNull(email);
            
            if (userOptional.isEmpty()) {
                log.warn("사용자를 찾을 수 없습니다: {}", email);
                return;
            }

            User user = userOptional.get();
            
            // 퇴장 처리 (DB 삭제 + 참가자 목록 반환)
            Map<Long, String> participants = chatRoomService.leaveRoom(sessionIdLong, user.getId());
            
            // 퇴장 메시지 브로드캐스트
            SystemMessage leaveMessage = SystemMessage.leave(
                sessionIdLong,
                user.getId(),
                user.getNickname(),
                participants
            );
            
            messagingTemplate.convertAndSend("/topic/room/" + sessionIdLong, leaveMessage);
            
        } catch (NumberFormatException e) {
            log.error("잘못된 sessionId 형식: {}", sessionId);
        } catch (Exception e) {
            log.error("WebSocket 해제 처리 중 오류 발생", e);
        }
    }

    // 명시적 입장 처리
    // 클라이언트가 /app/chat.enter 로 메시지를 보내면 호출됨
    @MessageMapping("/chat.enter")
    public void enterRoom(@Payload Map<String, Object> payload, SimpMessageHeaderAccessor headerAccessor) {
        try {
            // sessionId 추출
            Object sessionIdObj = payload.get("sessionId");
            if (sessionIdObj == null) {
                log.warn("입장 요청에 sessionId가 없습니다.");
                return;
            }
            
            Long sessionIdLong;
            try {
                sessionIdLong = Long.parseLong(sessionIdObj.toString());
            } catch (NumberFormatException e) {
                log.warn("잘못된 sessionId 형식: {}", sessionIdObj);
                return;
            }
            
            // 인증 정보 가져오기
            Authentication authentication = (Authentication) headerAccessor.getUser();
            
            if (authentication == null || !authentication.isAuthenticated()) {
                log.warn("인증되지 않은 사용자의 입장 시도");
                SystemMessage errorMessage = SystemMessage.error(sessionIdLong, "인증이 필요합니다.");
                messagingTemplate.convertAndSend("/topic/room/" + sessionIdLong, errorMessage);
                return;
            }

            String email = authentication.getName();
            Optional<User> userOptional = userRepository.findByEmailAndDeletedAtIsNull(email);
            
            if (userOptional.isEmpty()) {
                log.warn("사용자를 찾을 수 없습니다: {}", email);
                SystemMessage errorMessage = SystemMessage.error(sessionIdLong, "사용자를 찾을 수 없습니다.");
                messagingTemplate.convertAndSend("/topic/room/" + sessionIdLong, errorMessage);
                return;
            }

            User user = userOptional.get();
            
            // 세션 속성에 sessionId 저장 (퇴장 시 사용)
            headerAccessor.getSessionAttributes().put("sessionId", sessionIdLong.toString());
            
            // 1. 이미 같은 방에 참여 중이면 무시 (중복 입장 방지)
            if (chatRoomService.isParticipating(sessionIdLong, user.getId())) {
                log.debug("사용자 {} (ID: {})가 이미 세션 {}에 참여 중입니다.", 
                    user.getNickname(), user.getId(), sessionIdLong);
                return;
            }
            
            // 2. 다른 방에 참여 중이면 자동 퇴장
            Long currentSessionId = chatRoomService.getCurrentSessionId(user.getId());
            if (currentSessionId != null && !currentSessionId.equals(sessionIdLong)) {
                // 이전 방에서 퇴장
                Map<Long, String> participants = chatRoomService.leaveRoom(currentSessionId, user.getId());
                SystemMessage leaveMessage = SystemMessage.leave(
                    currentSessionId, user.getId(), user.getNickname(), participants
                );
                messagingTemplate.convertAndSend("/topic/room/" + currentSessionId, leaveMessage);
            }
            
            // 3. 새 방 입장 처리 (DB 저장 + 참가자 목록 반환)
            Map<Long, String> participants = chatRoomService.joinRoom(sessionIdLong, user.getId());
            
            // 입장 메시지 브로드캐스트
            SystemMessage enterMessage = SystemMessage.enter(
                sessionIdLong,
                user.getId(),
                user.getNickname(),
                participants
            );
            
            messagingTemplate.convertAndSend("/topic/room/" + sessionIdLong, enterMessage);
            
            log.info("사용자 {} (ID: {})가 세션 {}에 입장했습니다. (참가자: {}명)", 
                user.getNickname(), user.getId(), sessionIdLong, participants.size());
            
        } catch (IllegalArgumentException e) {
            log.error("입장 처리 실패: {}", e.getMessage());
            try {
                Long sessionIdLong = Long.parseLong(payload.get("sessionId").toString());
                SystemMessage errorMessage = SystemMessage.error(sessionIdLong, e.getMessage());
                messagingTemplate.convertAndSend("/topic/room/" + sessionIdLong, errorMessage);
            } catch (Exception ignored) {}
        } catch (Exception e) {
            log.error("입장 처리 중 오류 발생", e);
            try {
                Long sessionIdLong = Long.parseLong(payload.get("sessionId").toString());
                SystemMessage errorMessage = SystemMessage.error(sessionIdLong, "입장 처리 중 오류가 발생했습니다.");
                messagingTemplate.convertAndSend("/topic/room/" + sessionIdLong, errorMessage);
            } catch (Exception ignored) {}
        }
    }

    // 채팅 메시지 수신 및 브로드캐스트
    // 클라이언트가 /app/chat.send 로 메시지를 보내면 호출됨
    @MessageMapping("/chat.send")
    public void sendMessage(@Payload ChatMessage message, SimpMessageHeaderAccessor headerAccessor) {
        try {
            // 인증 정보 가져오기 (WebSocket 세션에서만)
            Authentication authentication = (Authentication) headerAccessor.getUser();
            
            if (authentication == null || !authentication.isAuthenticated()) {
                log.warn("인증되지 않은 사용자의 메시지 전송 시도");
                SystemMessage errorMessage = SystemMessage.error(message.getSessionId(), "인증이 필요합니다.");
                messagingTemplate.convertAndSend("/topic/room/" + message.getSessionId(), errorMessage);
                return;
            }

            String email = authentication.getName();
            Optional<User> userOptional = userRepository.findByEmailAndDeletedAtIsNull(email);
            
            if (userOptional.isEmpty()) {
                log.warn("사용자를 찾을 수 없습니다: {}", email);
                SystemMessage errorMessage = SystemMessage.error(message.getSessionId(), "사용자를 찾을 수 없습니다.");
                messagingTemplate.convertAndSend("/topic/room/" + message.getSessionId(), errorMessage);
                return;
            }

            User user = userOptional.get();
            
            // 세션 참여 여부 검증 (보안)
            if (!chatRoomService.isParticipating(message.getSessionId(), user.getId())) {
                log.warn("사용자 {} (ID: {})가 세션 {}에 참여하지 않았습니다.", 
                    user.getNickname(), user.getId(), message.getSessionId());
                SystemMessage errorMessage = SystemMessage.error(message.getSessionId(), "세션에 참여하지 않았습니다.");
                messagingTemplate.convertAndSend("/topic/room/" + message.getSessionId(), errorMessage);
                return;
            }
            
            // 메시지에 사용자 정보 설정 (클라이언트가 보낸 정보를 덮어씀)
            message.setUserId(user.getId());
            message.setNickname(user.getNickname());
            message.setTimestamp(java.time.LocalDateTime.now());
            
            // 브로드캐스트 (SimpMessagingTemplate 사용)
            messagingTemplate.convertAndSend("/topic/room/" + message.getSessionId(), message);
            
        } catch (Exception e) {
            log.error("메시지 전송 처리 중 오류 발생", e);
            SystemMessage errorMessage = SystemMessage.error(message.getSessionId(), "메시지 전송 중 오류가 발생했습니다.");
            messagingTemplate.convertAndSend("/topic/room/" + message.getSessionId(), errorMessage);
        }
    }

    // 녹음 시작 메시지 수신 및 브로드캐스트
    // 클라이언트가 /app/recording.start 로 메시지를 보내면 호출됨
    @MessageMapping("/recording.start")
    public void recordingStart(@Payload Map<String, Object> payload, SimpMessageHeaderAccessor headerAccessor) {
        try {
            // sessionId 추출
            Object sessionIdObj = payload.get("sessionId");
            if (sessionIdObj == null) {
                log.warn("녹음 시작 요청에 sessionId가 없습니다.");
                return;
            }
            
            Long sessionIdLong;
            try {
                sessionIdLong = Long.parseLong(sessionIdObj.toString());
            } catch (NumberFormatException e) {
                log.warn("잘못된 sessionId 형식: {}", sessionIdObj);
                return;
            }

            // 인증 정보 가져오기
            Authentication authentication = (Authentication) headerAccessor.getUser();
            
            if (authentication == null || !authentication.isAuthenticated()) {
                log.warn("인증되지 않은 사용자의 녹음 시작 시도");
                SystemMessage errorMessage = SystemMessage.error(sessionIdLong, "인증이 필요합니다.");
                messagingTemplate.convertAndSend("/topic/room/" + sessionIdLong, errorMessage);
                return;
            }

            String email = authentication.getName();
            Optional<User> userOptional = userRepository.findByEmailAndDeletedAtIsNull(email);
            
            if (userOptional.isEmpty()) {
                log.warn("사용자를 찾을 수 없습니다: {}", email);
                SystemMessage errorMessage = SystemMessage.error(sessionIdLong, "사용자를 찾을 수 없습니다.");
                messagingTemplate.convertAndSend("/topic/room/" + sessionIdLong, errorMessage);
                return;
            }

            User user = userOptional.get();
            
            // 세션 참여 여부 검증
            if (!chatRoomService.isParticipating(sessionIdLong, user.getId())) {
                log.warn("사용자 {} (ID: {})가 세션 {}에 참여하지 않았습니다.", 
                    user.getNickname(), user.getId(), sessionIdLong);
                SystemMessage errorMessage = SystemMessage.error(sessionIdLong, "세션에 참여하지 않았습니다.");
                messagingTemplate.convertAndSend("/topic/room/" + sessionIdLong, errorMessage);
                return;
            }

            // 세션 조회 및 호스트 확인
            Optional<Session> sessionOptional = videoSessionRepository.findById(sessionIdLong);
            if (sessionOptional.isEmpty()) {
                log.warn("세션을 찾을 수 없습니다: {}", sessionIdLong);
                SystemMessage errorMessage = SystemMessage.error(sessionIdLong, "세션을 찾을 수 없습니다.");
                messagingTemplate.convertAndSend("/topic/room/" + sessionIdLong, errorMessage);
                return;
            }

            Session session = sessionOptional.get();
            if (session.getHost() == null || !session.getHost().getId().equals(user.getId())) {
                log.warn("사용자 {} (ID: {})가 세션 {}의 호스트가 아닙니다.", 
                    user.getNickname(), user.getId(), sessionIdLong);
                SystemMessage errorMessage = SystemMessage.error(sessionIdLong, "호스트만 녹음을 시작할 수 있습니다.");
                messagingTemplate.convertAndSend("/topic/room/" + sessionIdLong, errorMessage);
                return;
            }
            
            // 녹음 시작 메시지 브로드캐스트
            SystemMessage recordingStartMessage = SystemMessage.recordingStart(sessionIdLong, user.getId());
            messagingTemplate.convertAndSend("/topic/room/" + sessionIdLong, recordingStartMessage);
            
            log.info("녹음 시작: sessionId={}, userId={}", sessionIdLong, user.getId());
            
        } catch (Exception e) {
            log.error("녹음 시작 처리 중 오류 발생", e);
            try {
                Long sessionIdLong = Long.parseLong(payload.get("sessionId").toString());
                SystemMessage errorMessage = SystemMessage.error(sessionIdLong, "녹음 시작 중 오류가 발생했습니다.");
                messagingTemplate.convertAndSend("/topic/room/" + sessionIdLong, errorMessage);
            } catch (Exception ignored) {}
        }
    }

    // 녹음 중지 중 메시지 수신 및 브로드캐스트 (5초 딜레이)
    // 클라이언트가 /app/recording.stopping 로 메시지를 보내면 호출됨
    @MessageMapping("/recording.stopping")
    public void recordingStopping(@Payload Map<String, Object> payload, SimpMessageHeaderAccessor headerAccessor) {
        try {
            // sessionId 추출
            Object sessionIdObj = payload.get("sessionId");
            if (sessionIdObj == null) {
                log.warn("녹음 중지 중 요청에 sessionId가 없습니다.");
                return;
            }
            
            Long sessionIdLong;
            try {
                sessionIdLong = Long.parseLong(sessionIdObj.toString());
            } catch (NumberFormatException e) {
                log.warn("잘못된 sessionId 형식: {}", sessionIdObj);
                return;
            }

            // 인증 정보 가져오기
            Authentication authentication = (Authentication) headerAccessor.getUser();
            
            if (authentication == null || !authentication.isAuthenticated()) {
                log.warn("인증되지 않은 사용자의 녹음 중지 중 시도");
                SystemMessage errorMessage = SystemMessage.error(sessionIdLong, "인증이 필요합니다.");
                messagingTemplate.convertAndSend("/topic/room/" + sessionIdLong, errorMessage);
                return;
            }

            String email = authentication.getName();
            Optional<User> userOptional = userRepository.findByEmailAndDeletedAtIsNull(email);
            
            if (userOptional.isEmpty()) {
                log.warn("사용자를 찾을 수 없습니다: {}", email);
                SystemMessage errorMessage = SystemMessage.error(sessionIdLong, "사용자를 찾을 수 없습니다.");
                messagingTemplate.convertAndSend("/topic/room/" + sessionIdLong, errorMessage);
                return;
            }

            User user = userOptional.get();
            
            // 세션 참여 여부 검증
            if (!chatRoomService.isParticipating(sessionIdLong, user.getId())) {
                log.warn("사용자 {} (ID: {})가 세션 {}에 참여하지 않았습니다.", 
                    user.getNickname(), user.getId(), sessionIdLong);
                SystemMessage errorMessage = SystemMessage.error(sessionIdLong, "세션에 참여하지 않았습니다.");
                messagingTemplate.convertAndSend("/topic/room/" + sessionIdLong, errorMessage);
                return;
            }

            // 세션 조회 및 호스트 확인
            Optional<Session> sessionOptional = videoSessionRepository.findById(sessionIdLong);
            if (sessionOptional.isEmpty()) {
                log.warn("세션을 찾을 수 없습니다: {}", sessionIdLong);
                SystemMessage errorMessage = SystemMessage.error(sessionIdLong, "세션을 찾을 수 없습니다.");
                messagingTemplate.convertAndSend("/topic/room/" + sessionIdLong, errorMessage);
                return;
            }

            Session session = sessionOptional.get();
            if (session.getHost() == null || !session.getHost().getId().equals(user.getId())) {
                log.warn("사용자 {} (ID: {})가 세션 {}의 호스트가 아닙니다.", 
                    user.getNickname(), user.getId(), sessionIdLong);
                SystemMessage errorMessage = SystemMessage.error(sessionIdLong, "호스트만 녹음을 중지할 수 있습니다.");
                messagingTemplate.convertAndSend("/topic/room/" + sessionIdLong, errorMessage);
                return;
            }
            
            // 녹음 중지 중 메시지 브로드캐스트
            SystemMessage recordingStoppingMessage = SystemMessage.recordingStopping(sessionIdLong, user.getId());
            messagingTemplate.convertAndSend("/topic/room/" + sessionIdLong, recordingStoppingMessage);
            
            log.info("녹음 중지 중: sessionId={}, userId={}", sessionIdLong, user.getId());
            
        } catch (Exception e) {
            log.error("녹음 중지 중 처리 중 오류 발생", e);
            try {
                Long sessionIdLong = Long.parseLong(payload.get("sessionId").toString());
                SystemMessage errorMessage = SystemMessage.error(sessionIdLong, "녹음 중지 중 오류가 발생했습니다.");
                messagingTemplate.convertAndSend("/topic/room/" + sessionIdLong, errorMessage);
            } catch (Exception ignored) {}
        }
    }

    // 녹음 중지 메시지 수신 및 브로드캐스트
    // 클라이언트가 /app/recording.stop 로 메시지를 보내면 호출됨
    @MessageMapping("/recording.stop")
    public void recordingStop(@Payload Map<String, Object> payload, SimpMessageHeaderAccessor headerAccessor) {
        try {
            // sessionId 추출
            Object sessionIdObj = payload.get("sessionId");
            if (sessionIdObj == null) {
                log.warn("녹음 중지 요청에 sessionId가 없습니다.");
                return;
            }
            
            Long sessionIdLong;
            try {
                sessionIdLong = Long.parseLong(sessionIdObj.toString());
            } catch (NumberFormatException e) {
                log.warn("잘못된 sessionId 형식: {}", sessionIdObj);
                return;
            }

            // 인증 정보 가져오기
            Authentication authentication = (Authentication) headerAccessor.getUser();
            
            if (authentication == null || !authentication.isAuthenticated()) {
                log.warn("인증되지 않은 사용자의 녹음 중지 시도");
                SystemMessage errorMessage = SystemMessage.error(sessionIdLong, "인증이 필요합니다.");
                messagingTemplate.convertAndSend("/topic/room/" + sessionIdLong, errorMessage);
                return;
            }

            String email = authentication.getName();
            Optional<User> userOptional = userRepository.findByEmailAndDeletedAtIsNull(email);
            
            if (userOptional.isEmpty()) {
                log.warn("사용자를 찾을 수 없습니다: {}", email);
                SystemMessage errorMessage = SystemMessage.error(sessionIdLong, "사용자를 찾을 수 없습니다.");
                messagingTemplate.convertAndSend("/topic/room/" + sessionIdLong, errorMessage);
                return;
            }

            User user = userOptional.get();
            
            // 세션 참여 여부 검증
            if (!chatRoomService.isParticipating(sessionIdLong, user.getId())) {
                log.warn("사용자 {} (ID: {})가 세션 {}에 참여하지 않았습니다.", 
                    user.getNickname(), user.getId(), sessionIdLong);
                SystemMessage errorMessage = SystemMessage.error(sessionIdLong, "세션에 참여하지 않았습니다.");
                messagingTemplate.convertAndSend("/topic/room/" + sessionIdLong, errorMessage);
                return;
            }

            // 세션 조회 및 호스트 확인
            Optional<Session> sessionOptional = videoSessionRepository.findById(sessionIdLong);
            if (sessionOptional.isEmpty()) {
                log.warn("세션을 찾을 수 없습니다: {}", sessionIdLong);
                SystemMessage errorMessage = SystemMessage.error(sessionIdLong, "세션을 찾을 수 없습니다.");
                messagingTemplate.convertAndSend("/topic/room/" + sessionIdLong, errorMessage);
                return;
            }

            Session session = sessionOptional.get();
            if (session.getHost() == null || !session.getHost().getId().equals(user.getId())) {
                log.warn("사용자 {} (ID: {})가 세션 {}의 호스트가 아닙니다.", 
                    user.getNickname(), user.getId(), sessionIdLong);
                SystemMessage errorMessage = SystemMessage.error(sessionIdLong, "호스트만 녹음을 중지할 수 있습니다.");
                messagingTemplate.convertAndSend("/topic/room/" + sessionIdLong, errorMessage);
                return;
            }
            
            // 녹음 중지 메시지 브로드캐스트
            SystemMessage recordingStopMessage = SystemMessage.recordingStop(sessionIdLong, user.getId());
            messagingTemplate.convertAndSend("/topic/room/" + sessionIdLong, recordingStopMessage);
            
            log.info("녹음 중지: sessionId={}, userId={}", sessionIdLong, user.getId());
            
        } catch (Exception e) {
            log.error("녹음 중지 처리 중 오류 발생", e);
            try {
                Long sessionIdLong = Long.parseLong(payload.get("sessionId").toString());
                SystemMessage errorMessage = SystemMessage.error(sessionIdLong, "녹음 중지 중 오류가 발생했습니다.");
                messagingTemplate.convertAndSend("/topic/room/" + sessionIdLong, errorMessage);
            } catch (Exception ignored) {}
        }
    }
}
