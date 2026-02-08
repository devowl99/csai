package com.ssafy.a405.backend.dto.response.chat;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

@Getter
@NoArgsConstructor
@AllArgsConstructor
public class SystemMessage {

    // 시스템 메시지

    private MessageType type;        // 메시지 타입 (ENTER, LEAVE, TOPIC_UPDATE, QUESTION_UPDATE)
    private Long sessionId;          // 세션 방 ID
    private Long userId;             // 사용자 ID
    private String nickname;         // 닉네임
    private Map<Long, String> participants; // 참가자 목록 (userId -> nickname 매핑)
    private LocalDateTime timestamp; // 시간
    private String content;          // TOPIC_UPDATE, QUESTION_UPDATE 타입일 경우 주제/질문 내용

    public enum MessageType {
        ENTER,              // 입장
        LEAVE,              // 퇴장
        END,                // 세션 종료
        ERROR,              // 에러
        TOPIC_UPDATE,       // 주제 업데이트
        QUESTION_UPDATE,    // 질문 업데이트
        RECORDING_START,    // 녹음 시작
        RECORDING_STOP,     // 녹음 중지
        RECORDING_STOPPING  // 녹음 중지 중 (5초 딜레이)
    }

    // 입장 메시지 생성
    public static SystemMessage enter(Long sessionId, Long userId, String nickname, Map<Long, String> participants) {
        return new SystemMessage(
            MessageType.ENTER,
            sessionId,
            userId,
            nickname,
            participants,
            LocalDateTime.now(),
            null
        );
    }

    // 퇴장 메시지 생성
    public static SystemMessage leave(Long sessionId, Long userId, String nickname, Map<Long, String> participants) {
        return new SystemMessage(
            MessageType.LEAVE,
            sessionId,
            userId,
            nickname,
            participants,
            LocalDateTime.now(),
            null
        );
    }

    // 세션 종료 메시지 생성
    public static SystemMessage end(Long sessionId, String message) {
        return new SystemMessage(
            MessageType.END,
            sessionId,
            null,
            message, // 종료 메시지 (예: "세션이 종료되었습니다.")
            null,
            LocalDateTime.now(),
            null
        );
    }

    // 에러 메시지 생성 (nickname에 에러 메시지 포함)
    public static SystemMessage error(Long sessionId, String errorMessage) {
        return new SystemMessage(
            MessageType.ERROR,
            sessionId,
            null,
            errorMessage, // 에러 메시지를 nickname 필드에 저장
            null,
            LocalDateTime.now(),
            null
        );
    }

    // 주제 업데이트 메시지 생성
    public static SystemMessage topicUpdate(Long sessionId, Long userId, String content) {
        return new SystemMessage(
            MessageType.TOPIC_UPDATE,
            sessionId,
            userId,
            null,
            null,
            LocalDateTime.now(),
            content
        );
    }

    // 질문 업데이트 메시지 생성
    public static SystemMessage questionUpdate(Long sessionId, Long userId, String content) {
        return new SystemMessage(
            MessageType.QUESTION_UPDATE,
            sessionId,
            userId,
            null,
            null,
            LocalDateTime.now(),
            content
        );
    }

    // 녹음 시작 메시지 생성
    public static SystemMessage recordingStart(Long sessionId, Long userId) {
        return new SystemMessage(
            MessageType.RECORDING_START,
            sessionId,
            userId,
            null,
            null,
            LocalDateTime.now(),
            null
        );
    }

    // 녹음 중지 메시지 생성
    public static SystemMessage recordingStop(Long sessionId, Long userId) {
        return new SystemMessage(
            MessageType.RECORDING_STOP,
            sessionId,
            userId,
            null,
            null,
            LocalDateTime.now(),
            null
        );
    }

    // 녹음 중지 중 메시지 생성 (5초 딜레이)
    public static SystemMessage recordingStopping(Long sessionId, Long userId) {
        return new SystemMessage(
            MessageType.RECORDING_STOPPING,
            sessionId,
            userId,
            null,
            null,
            LocalDateTime.now(),
            null
        );
    }
}
