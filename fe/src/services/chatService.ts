/**
 * STOMP 기반 채팅 서비스
 * CHAT_API.md 스펙에 따른 WebSocket 채팅 구현
 */

import SockJS from 'sockjs-client';
import Stomp, { Client, Frame, Message as StompMessage } from 'stompjs';
import { SendMessageRequest, Message } from '@/types/chat';

/**
 * 채팅 서비스 설정
 */
interface ChatServiceConfig {
    baseUrl: string; // 기본 URL (예: http://localhost:8080)
}

/**
 * 채팅 서비스 클래스
 */
class ChatService {
    private stompClient: Client | null = null;
    private socket: WebSocket | null = null;
    private config: ChatServiceConfig;
    private currentSessionId: number | null = null;
    private messageCallback: ((message: Message) => void) | null = null;
    private errorCallback: ((error: string) => void) | null = null;
    private connectionCallback: ((connected: boolean) => void) | null = null;

    constructor(config?: Partial<ChatServiceConfig>) {
        this.config = {
            baseUrl: config?.baseUrl || 'http://localhost:8080',
        };
    }

    /**
     * WebSocket 연결 및 STOMP 초기화
     * @param sessionId - 참여할 세션 ID
     */
    public connect(sessionId: number): Promise<void> {
        return new Promise((resolve, reject) => {
            if (this.stompClient?.connected) {
                console.warn('[ChatService] Already connected');
                resolve();
                return;
            }

            this.currentSessionId = sessionId;

            // SockJS를 사용한 WebSocket 연결
            const socketUrl = `${this.config.baseUrl}/ws/chat`;
            console.log(`[ChatService] Connecting to ${socketUrl}...`);

            this.socket = new SockJS(socketUrl) as unknown as WebSocket;
            this.stompClient = Stomp.over(this.socket);

            // 디버그 로그 비활성화 (프로덕션)
            this.stompClient.debug = () => { }; // null 대신 빈 함수 사용

            // STOMP 연결
            this.stompClient.connect(
                {}, // 헤더 (인증은 쿠키로 자동 전달)
                (frame?: Frame) => {
                    console.log('[ChatService] Connected:', frame);
                    this.onConnected(sessionId);
                    this.connectionCallback?.(true);
                    resolve();
                },
                (error: string | Frame) => {
                    const errorMsg = typeof error === 'string' ? error : error.toString();
                    console.error('[ChatService] Connection error:', errorMsg);
                    this.connectionCallback?.(false);
                    this.errorCallback?.('채팅 연결에 실패했습니다.');
                    reject(new Error(errorMsg));
                }
            );
        });
    }

    /**
     * 연결 성공 후 세션 방 구독
     */
    private onConnected(sessionId: number): void {
        if (!this.stompClient || !this.stompClient.connected) {
            console.error('[ChatService] Not connected');
            return;
        }

        // 세션 방 구독 (자동 입장 처리)
        const topic = `/topic/room/${sessionId}`;
        console.log(`[ChatService] Subscribing to ${topic}...`);

        this.stompClient.subscribe(topic, (message: StompMessage) => {
            this.handleMessage(message);
        });

        console.log('[ChatService] Subscription successful');
    }

    /**
     * 메시지 수신 처리
     */
    private handleMessage(message: StompMessage): void {
        try {
            const data = JSON.parse(message.body);
            console.log('[ChatService] Received message:', data);

            // END 메시지 처리
            if (data.type === 'END') {
                console.log('[ChatService] END message received, disconnecting...');
                // END 메시지 수신 시 연결 해제
                this.disconnect();
            }

            if (this.messageCallback) {
                this.messageCallback(data);
            }
        } catch (error) {
            console.error('[ChatService] Failed to parse message:', error);
        }
    }

    /**
     * 채팅 메시지 전송
     * @param content - 메시지 내용
     */
    public sendMessage(content: string): void {
        if (!this.stompClient || !this.stompClient.connected) {
            console.error('[ChatService] Not connected');
            this.errorCallback?.('채팅에 연결되지 않았습니다.');
            return;
        }

        if (!this.currentSessionId) {
            console.error('[ChatService] No session ID');
            this.errorCallback?.('세션 정보가 없습니다.');
            return;
        }

        if (!content.trim()) {
            return;
        }

        const request: SendMessageRequest = {
            sessionId: this.currentSessionId,
            content: content.trim(),
        };

        try {
            this.stompClient.send('/app/chat.send', {}, JSON.stringify(request));
            console.log('[ChatService] Message sent:', request);
        } catch (error) {
            console.error('[ChatService] Failed to send message:', error);
            this.errorCallback?.('메시지 전송에 실패했습니다.');
        }
    }

    /**
     * 연결 해제
     */
    public disconnect(): void {
        if (this.stompClient) {
            console.log('[ChatService] Disconnecting...');
            this.stompClient.disconnect(() => {
                console.log('[ChatService] Disconnected');
                this.connectionCallback?.(false);
            });
            this.stompClient = null;
        }

        this.socket = null;
        this.currentSessionId = null;
    }

    /**
     * 메시지 수신 콜백 설정
     * @param callback - 메시지 수신 시 호출될 함수
     */
    public onMessage(callback: (message: Message) => void): void {
        this.messageCallback = callback;
    }

    /**
     * 에러 콜백 설정
     * @param callback - 에러 발생 시 호출될 함수
     */
    public onError(callback: (error: string) => void): void {
        this.errorCallback = callback;
    }

    /**
     * 연결 상태 변경 콜백 설정
     * @param callback - 연결 상태 변경 시 호출될 함수
     */
    public onConnectionChange(callback: (connected: boolean) => void): void {
        this.connectionCallback = callback;
    }

    /**
     * 연결 상태 확인
     */
    public isConnected(): boolean {
        return this.stompClient?.connected || false;
    }
}

// 싱글톤 인스턴스 생성 및 export
export const chatService = new ChatService();
