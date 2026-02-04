/**
 * STOMP 채팅 Context
 * 채팅 상태 관리 및 Hook 제공
 */

import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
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

    // 채팅 서비스 콜백 설정 (webrtcService만 사용)
    useEffect(() => {
        console.log('[ChatContext] Setting up webrtcService callbacks');
        
        // webrtcService 메시지 수신 콜백 (webrtcService가 채팅 연결을 담당)
        const handleChatMessage = (data: any) => {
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
                    timestamp: data.timestamp ? (typeof data.timestamp === 'string' ? data.timestamp : new Date(data.timestamp).toISOString()) : new Date().toISOString(),
                } as SystemMessage;
            } else {
                // ChatMessage (일반 채팅 메시지)
                message = {
                    sessionId: data.sessionId || 0,
                    userId: data.userId || 0,
                    nickname: data.nickname || 'Unknown',
                    content: data.content || '',
                    timestamp: data.timestamp ? (typeof data.timestamp === 'string' ? data.timestamp : new Date(data.timestamp).toISOString()) : new Date().toISOString(),
                } as ChatMessage;
            }

            console.log('[ChatContext] Converted message:', message);

            // 메시지 추가 (중복 방지)
            setMessages((prev) => {
                // 같은 메시지가 이미 있는지 확인 (userId, type, timestamp로 판단)
                const isDuplicate = prev.some((existingMsg) => {
                    if (isSystemMessage(message) && isSystemMessage(existingMsg)) {
                        return existingMsg.type === message.type &&
                               existingMsg.userId === message.userId &&
                               existingMsg.sessionId === message.sessionId;
                    } else if (!isSystemMessage(message) && !isSystemMessage(existingMsg)) {
                        return existingMsg.userId === message.userId &&
                               existingMsg.content === message.content &&
                               existingMsg.sessionId === message.sessionId &&
                               Math.abs(new Date(existingMsg.timestamp).getTime() - new Date(message.timestamp).getTime()) < 1000; // 1초 이내
                    }
                    return false;
                });
                
                if (isDuplicate) {
                    console.log('[ChatContext] Duplicate message ignored:', message);
                    return prev;
                }
                
                return [...prev, message];
            });

            // SystemMessage인 경우 참가자 목록 업데이트
            if (isSystemMessage(message)) {
                if (message.participants) {
                    setParticipants(message.participants);
                }
            }
        };

        // webrtcService 연결 상태 콜백
        const handleConnectionChange = (connected: boolean) => {
            console.log('[ChatContext] Connection status from webrtcService:', connected);
            setIsConnected(connected);
        };

        // 콜백 등록 (항상 등록하여 메시지를 놓치지 않도록)
        webrtcService.onChatMessage(handleChatMessage);
        webrtcService.onConnectionChange(handleConnectionChange);
        
        console.log('[ChatContext] Callbacks registered');

        // Cleanup (필요시 콜백 제거)
        return () => {
            // 콜백은 webrtcService에서 관리하므로 여기서는 제거하지 않음
            // 대신 메시지 초기화만 수행
            setMessages([]);
            setParticipants([]);
            setIsConnected(false);
        };
    }, []);

    /**
     * 채팅 연결
     * @param sessionId - 참여할 세션 ID
     * 
     * 주의: 실제 채팅 연결은 webrtcService.joinRoom()에서 처리됩니다.
     * 이 함수는 메시지 초기화만 수행합니다.
     */
    const connect = async (sessionId: number): Promise<void> => {
        // webrtcService.joinRoom()이 채팅 연결을 담당하므로
        // 여기서는 메시지 초기화만 수행
        setMessages([]);
        setParticipants([]);
        console.log('[ChatContext] connect called (messages cleared, actual connection via webrtcService)');
    };

    /**
     * 채팅 연결 해제
     * 
     * 주의: 실제 채팅 연결 해제는 webrtcService.leaveRoom()에서 처리됩니다.
     * 이 함수는 상태 초기화만 수행합니다.
     */
    const disconnect = (): void => {
        // webrtcService.leaveRoom()이 채팅 연결 해제를 담당하므로
        // 여기서는 상태 초기화만 수행
        setMessages([]);
        setParticipants([]);
        setIsConnected(false);
        console.log('[ChatContext] disconnect called (state cleared, actual disconnection via webrtcService)');
    };

    /**
     * 메시지 전송
     * @param content - 메시지 내용
     */
    const sendMessage = (content: string): void => {
        // webrtcService가 채팅 연결을 담당하므로 webrtcService를 통해 메시지 전송
        webrtcService.sendChatMessage(content);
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
