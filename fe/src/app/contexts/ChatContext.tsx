/**
 * STOMP 채팅 Context
 * 채팅 상태 관리 및 Hook 제공
 */

import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { webrtcService } from '@/services/webrtcService';
import { Message, isSystemMessage, SystemMessage, ChatMessage } from '@/types/chat';

/**
 * 참가자 정보
 */
export interface ChatParticipant {
    userId: number;
    nickname: string;
}

/**
 * 채팅 Context 타입
 */
interface ChatContextType {
    messages: Message[];
    participants: ChatParticipant[]; // 통합된 참가자 정보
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
    const [participants, setParticipants] = useState<ChatParticipant[]>([]);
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
                const participantsList = message.participants;
                if (participantsList && participantsList.length > 0) {
                    // participants는 userId 리스트이므로, 각 userId에 대한 닉네임을 찾아서 ChatParticipant[]로 변환
                    setParticipants((prevParticipants: ChatParticipant[]) => {
                        // 기존 참가자 정보를 Map으로 변환 (빠른 조회를 위해)
                        const existingMap = new Map<number, string>();
                        prevParticipants.forEach((p: ChatParticipant) => existingMap.set(p.userId, p.nickname));
                        
                        // ENTER 메시지에서 받은 닉네임 정보 추가/업데이트
                        if (message.type === 'ENTER' && message.userId && message.nickname) {
                            existingMap.set(message.userId, message.nickname);
                        }
                        
                        // LEAVE 메시지인 경우 해당 참가자 제거
                        if (message.type === 'LEAVE' && message.userId) {
                            existingMap.delete(message.userId);
                        }
                        
                        // 새로운 참가자 목록 생성
                        // participantsList는 userId 리스트이므로, 각 userId에 대한 닉네임을 찾음
                        const newParticipants: ChatParticipant[] = participantsList
                            .map((userId: number) => {
                                // 1. ENTER 메시지에서 받은 닉네임 (가장 최신)
                                if (message.type === 'ENTER' && message.userId === userId && message.nickname) {
                                    return { userId, nickname: message.nickname };
                                }
                                
                                // 2. 기존 Map에서 찾기
                                const existingNickname = existingMap.get(userId);
                                if (existingNickname) {
                                    return { userId, nickname: existingNickname };
                                }
                                
                                // 3. 메시지 히스토리에서 찾기 (이전 ENTER 메시지)
                                const enterMsg = messages.find(
                                    (msg: Message) => isSystemMessage(msg) && 
                                    msg.type === 'ENTER' && 
                                    msg.userId === userId
                                );
                                if (enterMsg && isSystemMessage(enterMsg) && enterMsg.nickname) {
                                    return { userId, nickname: enterMsg.nickname };
                                }
                                
                                // 4. 기본값
                                return { userId, nickname: `사용자 ${userId}` };
                            });
                        
                        return newParticipants;
                    });
                } else {
                    // participants가 없는 경우 (END, ERROR 등)
                    // ENTER/LEAVE 메시지인 경우 개별 참가자 추가/제거
                    if (message.type === 'ENTER' && message.userId && message.nickname) {
                        setParticipants((prev: ChatParticipant[]) => {
                            // 이미 존재하는지 확인
                            if (prev.some((p: ChatParticipant) => p.userId === message.userId)) {
                                // 업데이트
                                return prev.map((p: ChatParticipant) => 
                                    p.userId === message.userId 
                                        ? { userId: message.userId!, nickname: message.nickname! }
                                        : p
                                );
                            }
                            // 추가
                            return [...prev, { userId: message.userId, nickname: message.nickname }];
                        });
                    } else if (message.type === 'LEAVE' && message.userId) {
                        setParticipants((prev: ChatParticipant[]) => prev.filter((p: ChatParticipant) => p.userId !== message.userId));
                    }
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
