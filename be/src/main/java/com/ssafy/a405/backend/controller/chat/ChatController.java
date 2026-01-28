package com.ssafy.a405.backend.controller.chat;

import com.ssafy.a405.backend.domain.entity.User;
import com.ssafy.a405.backend.dto.request.chat.ChatMessage;
import com.ssafy.a405.backend.dto.response.chat.SystemMessage;
import com.ssafy.a405.backend.repository.UserRepository;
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
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Controller;
import org.springframework.web.socket.messaging.SessionConnectedEvent;
import org.springframework.web.socket.messaging.SessionDisconnectEvent;
import org.springframework.web.socket.messaging.SessionSubscribeEvent;

import java.util.List;
import java.util.Optional;

@Slf4j
@Controller
@RequiredArgsConstructor
public class ChatController {

    private final ChatRoomService chatRoomService;
    private final UserRepository userRepository;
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
                return;
            }

            String email = authentication.getName();
            Optional<User> userOptional = userRepository.findByEmailAndDeletedAtIsNull(email);
            
            if (userOptional.isEmpty()) {
                log.warn("사용자를 찾을 수 없습니다: {}", email);
                return;
            }

            User user = userOptional.get();
            
            // 세션 속성에 sessionId 저장 (퇴장 시 사용)
            headerAccessor.getSessionAttributes().put("sessionId", sessionIdStr);
            
            // 입장 처리 (DB 저장 + 참가자 목록 반환)
            List<Long> participants = chatRoomService.joinRoom(sessionIdLong, user.getId());
            
            // 입장 메시지 브로드캐스트
            SystemMessage enterMessage = SystemMessage.enter(
                sessionIdLong,
                user.getId(),
                user.getNickname(),
                participants
            );
            
            messagingTemplate.convertAndSend("/topic/room/" + sessionIdLong, enterMessage);
            log.info("사용자 {} (ID: {})가 세션 {}에 입장했습니다.", user.getNickname(), user.getId(), sessionIdLong);
            
        } catch (NumberFormatException e) {
            log.error("잘못된 sessionId 형식: {}", sessionIdStr);
        } catch (IllegalArgumentException e) {
            log.error("입장 처리 실패: {}", e.getMessage());
        } catch (Exception e) {
            log.error("WebSocket 구독 처리 중 오류 발생", e);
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
            
            // 현재 인증된 사용자 정보 가져오기
            Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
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
            List<Long> participants = chatRoomService.leaveRoom(sessionIdLong, user.getId());
            
            // 퇴장 메시지 브로드캐스트
            SystemMessage leaveMessage = SystemMessage.leave(
                sessionIdLong,
                user.getId(),
                user.getNickname(),
                participants
            );
            
            messagingTemplate.convertAndSend("/topic/room/" + sessionIdLong, leaveMessage);
            log.info("사용자 {} (ID: {})가 세션 {}에서 퇴장했습니다.", user.getNickname(), user.getId(), sessionIdLong);
            
        } catch (NumberFormatException e) {
            log.error("잘못된 sessionId 형식: {}", sessionId);
        } catch (Exception e) {
            log.error("WebSocket 해제 처리 중 오류 발생", e);
        }
    }

    // 채팅 메시지 수신 및 브로드캐스트
    // 클라이언트가 /app/chat.send 로 메시지를 보내면 호출됨
    @MessageMapping("/chat.send")
    public void sendMessage(@Payload ChatMessage message, SimpMessageHeaderAccessor headerAccessor) {
        // 인증 정보 가져오기
        Authentication authentication = (Authentication) headerAccessor.getUser();
        if (authentication == null || !authentication.isAuthenticated()) {
            // WebSocket 세션에서 가져오기 실패 시 SecurityContextHolder 시도
            authentication = SecurityContextHolder.getContext().getAuthentication();
            if (authentication == null || !authentication.isAuthenticated()) {
                log.warn("인증되지 않은 사용자의 메시지 전송 시도");
                return;
            }
        }

        String email = authentication.getName();
        Optional<User> userOptional = userRepository.findByEmailAndDeletedAtIsNull(email);
        
        if (userOptional.isEmpty()) {
            log.warn("사용자를 찾을 수 없습니다: {}", email);
            return;
        }

        User user = userOptional.get();
        
        // 메시지에 사용자 정보 설정 (클라이언트가 보낸 정보를 덮어씀)
        message.setUserId(user.getId());
        message.setNickname(user.getNickname());
        message.setTimestamp(java.time.LocalDateTime.now());
        
        log.info("사용자 {} (ID: {})가 세션 {}에 메시지 전송: {}", 
            user.getNickname(), user.getId(), message.getSessionId(), message.getContent());
        
        // 브로드캐스트 (SimpMessagingTemplate 사용)
        messagingTemplate.convertAndSend("/topic/room/" + message.getSessionId(), message);
    }
}
