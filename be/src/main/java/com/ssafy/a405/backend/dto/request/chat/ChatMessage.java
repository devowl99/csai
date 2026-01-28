package com.ssafy.a405.backend.dto.request.chat;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class ChatMessage {
    
    // 채팅 메세지
    
    private Long messageId;          // 메시지 ID
    private Long sessionId;          // 세션 방 ID
    private Long userId;             // 발신자 ID
    private String nickname;         // 발신자 닉네임
    private String content;          // 메시지 내용
    private LocalDateTime timestamp; // 전송 시간
}
