/**
 * STOMP 채팅 Context
 * 채팅 상태 관리 및 Hook 제공
 */

import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { chatService } from '@/services/chatService';
import { Message, isSystemMessage, SystemMessage } from '@/types/chat';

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
        // 메시지 수신 콜백
        chatService.onMessage((message: Message) => {
            console.log('[ChatContext] Message received:', message);

            // 메시지 추가
            setMessages((prev) => [...prev, message]);

            // SystemMessage인 경우 참가자 목록 업데이트
            if (isSystemMessage(message)) {
                if (message.participants) {
                    setParticipants(message.participants);
                }
            }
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
        chatService.sendMessage(content);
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
