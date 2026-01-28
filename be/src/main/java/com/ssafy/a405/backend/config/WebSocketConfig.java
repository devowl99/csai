package com.ssafy.a405.backend.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.web.socket.config.annotation.EnableWebSocketMessageBroker;
import org.springframework.web.socket.config.annotation.StompEndpointRegistry;
import org.springframework.web.socket.config.annotation.WebSocketMessageBrokerConfigurer;

@Configuration
@EnableWebSocketMessageBroker
public class WebSocketConfig implements WebSocketMessageBrokerConfigurer {

    // WebSocket 엔드포인트 등록
    // 클라이언트가 ws://localhost:8080/ws/chat 으로 연결
    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {
        registry.addEndpoint("/ws/chat")
                .setAllowedOriginPatterns("*") // CORS 설정 (개발용 전체 허용, 배포 시에는 도메인 지정)
                .withSockJS(); // SockJS 지원 (브라우저 호환용)
    }

    // STOMP 메시지 브로커 설정
    // - /app/* : 클라이언트가 서버로 보내는 메시지 ex) /app/chat.send
    // - /topic/* : 서버가 클라이언트로 브로드캐스트하는 메시지 ex) /topic/room/1
    @Override
    public void configureMessageBroker(MessageBrokerRegistry config) {
        // 클라이언트 → 서버 메시지 prefix
        config.setApplicationDestinationPrefixes("/app");
        
        // 서버 → 클라이언트 브로드캐스트 prefix
        config.enableSimpleBroker("/topic");
    }
}
