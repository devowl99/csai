/**
 * STOMP 채팅 Context
 * 채팅 상태 관리 및 Hook 제공
 */

import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { chatService } from '@/services/chatService';
import { webrtcService } from '@/services/webrtcService';
import { Message, isSystemMessage, SystemMessage, ChatMessage } from '@/types/chat';

/**
 * 채팅 Context 타입
 */
interface ChatContextType {
    messages: Message[];
    participants: number[];
    isConnected: boolean;
    sendMessage: (content: string) => void;
    connect: (sessionId: number) => Promise<void>;
    disconnect: () => void;
}

const ChatContext = createContext<ChatContextType | undefined>(undefined);

/**
 * 채팅 Provider Props
 */
interface ChatProviderProps {
    children: ReactNode;
}

/**
 * STOMP 채팅 기능을 제공하는 Provider
 * 
 * @example
 * <ChatProvider>
 *   <InterviewRoom />
 * </ChatProvider>
 */
export function ChatProvider({ children }: ChatProviderProps) {
    const [messages, setMessages] = useState<Message[]>([]);
    const [participants, setParticipants] = useState<number[]>([]);
    const [isConnected, setIsConnected] = useState(false);

    // 채팅 서비스 콜백 설정
    useEffect(() => {
        // chatService 메시지 수신 콜백
        chatService.onMessage((message: Message) => {
            console.log('[ChatContext] Message received from chatService:', message);

            // 메시지 추가
            setMessages((prev) => [...prev, message]);

            // SystemMessage인 경우 참가자 목록 업데이트
            if (isSystemMessage(message)) {
                if (message.participants) {
                    setParticipants(message.participants);
                }
            }
        });

        // webrtcService 메시지 수신 콜백 (webrtcService가 채팅 연결을 담당하므로)
        webrtcService.onChatMessage((data: any) => {
            console.log('[ChatContext] Message received from webrtcService:', data);
            
            // 백엔드에서 오는 메시지 형식에 맞게 변환
            // SystemMessage: { type, sessionId, userId, nickname, participants, timestamp }
            // ChatMessage: { sessionId, userId, nickname, content, timestamp } (type 없음)
            let message: Message;
            
            if (data.type) {
                // SystemMessage (ENTER, LEAVE, END, ERROR)
                message = {
                    type: data.type,
                    sessionId: data.sessionId || 0,
                    userId: data.userId ?? null,
                    nickname: data.nickname || 'System',
                    participants: data.participants ?? null,
                    timestamp: data.timestamp ? new Date(data.timestamp).toISOString() : new Date().toISOString(),
                } as SystemMessage;
            } else {
                // ChatMessage (일반 채팅 메시지)
                message = {
                    sessionId: data.sessionId || 0,
                    userId: data.userId || 0,
                    nickname: data.nickname || 'Unknown',
                    content: data.content || '',
                    timestamp: data.timestamp ? new Date(data.timestamp).toISOString() : new Date().toISOString(),
                } as ChatMessage;
            }

            // 메시지 추가
            setMessages((prev) => [...prev, message]);

            // SystemMessage인 경우 참가자 목록 업데이트
            if (isSystemMessage(message)) {
                if (message.participants) {
                    setParticipants(message.participants);
                }
            }
        });

        // webrtcService 연결 상태 콜백
        webrtcService.onConnectionChange((connected: boolean) => {
            console.log('[ChatContext] Connection status from webrtcService:', connected);
            setIsConnected(connected);
        });

        // 에러 콜백
        chatService.onError((error: string) => {
            console.error('[ChatContext] Error:', error);
            // 에러를 시스템 메시지로 표시
            const errorMessage: SystemMessage = {
                type: 'ERROR',
                sessionId: 0,
                userId: null,
                nickname: error,
                participants: null,
                timestamp: new Date().toISOString(),
            };
            setMessages((prev) => [...prev, errorMessage]);
        });

        // 연결 상태 콜백
        chatService.onConnectionChange((connected: boolean) => {
            console.log('[ChatContext] Connection status:', connected);
            setIsConnected(connected);
        });

        // Cleanup
        return () => {
            chatService.disconnect();
        };
    }, []);

    /**
     * 채팅 연결
     * @param sessionId - 참여할 세션 ID
     */
    const connect = async (sessionId: number): Promise<void> => {
        try {
            await chatService.connect(sessionId);
            // 연결 성공 시 이전 메시지 초기화
            setMessages([]);
            setParticipants([]);
        } catch (error) {
            console.error('[ChatContext] Failed to connect:', error);
            throw error;
        }
    };

    /**
     * 채팅 연결 해제
     */
    const disconnect = (): void => {
        chatService.disconnect();
        setMessages([]);
        setParticipants([]);
        setIsConnected(false);
    };

    /**
     * 메시지 전송
     * @param content - 메시지 내용
     */
    const sendMessage = (content: string): void => {
        // webrtcService가 채팅 연결을 담당하므로 webrtcService를 통해 메시지 전송
        webrtcService.sendChatMessage(content);
        // chatService는 연결되어 있지 않을 수 있으므로 에러 처리
        try {
            chatService.sendMessage(content);
        } catch (error) {
            // chatService가 연결되어 있지 않아도 webrtcService로 전송되므로 무시
            console.log('[ChatContext] chatService not connected, using webrtcService only');
        }
    };

    return (
        <ChatContext.Provider
            value={{
                messages,
                participants,
                isConnected,
                sendMessage,
                connect,
                disconnect,
            }}
        >
            {children}
        </ChatContext.Provider>
    );
}

/**
 * STOMP 채팅 기능에 접근하기 위한 Hook
 * ChatProvider 내에서만 사용 가능
 * 
 * @returns ChatContext
 * @throws Error - Provider 외부에서 사용 시
 * 
 * @example
 * const { messages, sendMessage, isConnected } = useChat();
 */
export function useChat() {
    const context = useContext(ChatContext);
    if (!context) {
        throw new Error('useChat must be used within a ChatProvider');
    }
    return context;
}
