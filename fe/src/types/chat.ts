/**
 * STOMP 채팅 메시지 타입 정의
 * CHAT_API.md 스펙에 따른 타입 정의
 */

/**
 * 일반 채팅 메시지
 */
export interface ChatMessage {
    sessionId: number;
    userId: number;
    nickname: string;
    content: string;
    timestamp: string; // ISO 8601 형식
}

/**
 * 시스템 메시지 타입
 */
export type SystemMessageType = 'ENTER' | 'LEAVE' | 'ERROR' | 'END' | 'TOPIC_UPDATE' | 'QUESTION_UPDATE' | 'RECORDING_START' | 'RECORDING_STOP' | 'RECORDING_STOPPING';

/**
 * 시스템 메시지
 */
export interface SystemMessage {
    type: SystemMessageType;
    sessionId: number;
    userId: number | null;
    nickname: string; // ERROR 타입일 경우 에러 메시지가 들어감
    participants: number[] | null; // userId 리스트
    timestamp: string; // ISO 8601 형식
    content?: string; // TOPIC_UPDATE, QUESTION_UPDATE 타입일 경우 주제/질문 내용
}

/**
 * 메시지 전송 요청 형식
 */
export interface SendMessageRequest {
    sessionId: number;
    content: string;
}

/**
 * 통합 메시지 타입 (UI에서 사용)
 */
export type Message = ChatMessage | SystemMessage;

/**
 * 타입 가드: SystemMessage인지 확인
 */
export function isSystemMessage(message: Message): message is SystemMessage {
    return 'type' in message;
}

/**
 * 타입 가드: ChatMessage인지 확인
 */
export function isChatMessage(message: Message): message is ChatMessage {
    return !('type' in message);
}
