package com.ssafy.a405.backend.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.http.server.ServerHttpRequest;
import org.springframework.http.server.ServerHttpResponse;
import org.springframework.http.server.ServletServerHttpRequest;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.config.ChannelRegistration;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.socket.WebSocketHandler;
import org.springframework.web.socket.config.annotation.EnableWebSocketMessageBroker;
import org.springframework.web.socket.config.annotation.StompEndpointRegistry;
import org.springframework.web.socket.config.annotation.WebSocketMessageBrokerConfigurer;
import org.springframework.web.socket.server.support.HttpSessionHandshakeInterceptor;

import jakarta.servlet.http.HttpSession;
import java.util.Map;
import lombok.extern.slf4j.Slf4j;

@Slf4j
@Configuration
@EnableWebSocketMessageBroker
public class WebSocketConfig implements WebSocketMessageBrokerConfigurer {

    // WebSocket 엔드포인트 등록
    // 클라이언트가 ws://localhost:8080/ws/chat 으로 연결
    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {
        registry.addEndpoint("/ws/chat")
                .setAllowedOriginPatterns("*") // CORS 설정 (개발용 전체 허용, 배포 시에는 도메인 지정)
                .addInterceptors(new HttpSessionHandshakeInterceptor() {
                    @Override
                    public boolean beforeHandshake(ServerHttpRequest request, ServerHttpResponse response,
                                                   WebSocketHandler wsHandler, Map<String, Object> attributes) throws Exception {
                        // HTTP 세션에서 인증 정보 가져오기
                        if (request instanceof ServletServerHttpRequest) {
                            ServletServerHttpRequest servletRequest = (ServletServerHttpRequest) request;
                            HttpSession httpSession = servletRequest.getServletRequest().getSession(false);
                            
                            if (httpSession != null) {
                                // HTTP 세션의 SecurityContext 가져오기
                                SecurityContext securityContext = (SecurityContext) httpSession.getAttribute("SPRING_SECURITY_CONTEXT");
                                if (securityContext != null) {
                                    // WebSocket 세션 속성에 인증 정보 저장
                                    attributes.put("SPRING_SECURITY_CONTEXT", securityContext);
                                } else {
                                    log.warn("SecurityContext가 HTTP 세션에 없습니다.");
                                }
                            } else {
                                log.warn("HTTP 세션이 없습니다.");
                            }
                        }
                        return super.beforeHandshake(request, response, wsHandler, attributes);
                    }
                })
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

    // WebSocket 인증 정보 전달 설정
    // HTTP 세션의 인증 정보를 WebSocket 세션에 전달
    @Override
    public void configureClientInboundChannel(ChannelRegistration registration) {
        registration.interceptors(new ChannelInterceptor() {
            @Override
            public Message<?> preSend(Message<?> message, MessageChannel channel) {
                StompHeaderAccessor accessor = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
                
                if (accessor != null && StompCommand.CONNECT.equals(accessor.getCommand())) {
                    // WebSocket 세션 속성에서 인증 정보 가져오기
                    Map<String, Object> sessionAttributes = accessor.getSessionAttributes();
                    
                    if (sessionAttributes != null) {
                        SecurityContext securityContext = (SecurityContext) sessionAttributes.get("SPRING_SECURITY_CONTEXT");
                        if (securityContext != null) {
                            Authentication authentication = securityContext.getAuthentication();
                            if (authentication != null && authentication.isAuthenticated()) {
                                // WebSocket 세션에 인증 정보 설정
                                accessor.setUser(authentication);
                            }
                        } else {
                            log.warn("세션 속성에 SecurityContext가 없습니다.");
                        }
                    }
                }
                
                return message;
            }
        });
    }
}
