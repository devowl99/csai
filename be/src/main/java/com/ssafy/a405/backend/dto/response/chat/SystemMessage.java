package com.ssafy.a405.backend.dto.response.chat;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.List;

@Getter
@NoArgsConstructor
@AllArgsConstructor
public class SystemMessage {

    // 시스템 메시지

    private MessageType type;        // 메시지 타입 (ENTER, LEAVE)
    private Long sessionId;          // 세션 방 ID
    private Long userId;             // 사용자 ID
    private String nickname;         // 닉네임
    private List<Long> participants; // 참가자 목록 (userId 리스트)
    private LocalDateTime timestamp; // 시간

    public enum MessageType {
        ENTER,  // 입장
        LEAVE   // 퇴장
    }

    // 입장 메시지 생성
    public static SystemMessage enter(Long sessionId, Long userId, String nickname, List<Long> participants) {
        return new SystemMessage(
            MessageType.ENTER,
            sessionId,
            userId,
            nickname,
            participants,
            LocalDateTime.now()
        );
    }

    // 퇴장 메시지 생성
    public static SystemMessage leave(Long sessionId, Long userId, String nickname, List<Long> participants) {
        return new SystemMessage(
            MessageType.LEAVE,
            sessionId,
            userId,
            nickname,
            participants,
            LocalDateTime.now()
        );
    }
}
