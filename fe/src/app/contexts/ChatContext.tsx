/**
 * STOMP 채팅 Context
 * - 재입장 ENTER 메시지 누락 방지
 * - 늦게 입장한 참가자 닉네임 안정화
 */

import {
    createContext,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
    ReactNode,
} from "react";
import { webrtcService } from "@/services/webrtcService";
import { Message, isSystemMessage, SystemMessage, ChatMessage } from "@/types/chat";

/**
 * 참가자 정보
 */
export interface ChatParticipant {
    userId: number;
    nickname: string;
}

interface ChatContextType {
    messages: Message[];
    participants: ChatParticipant[];
    isConnected: boolean;
    sendMessage: (content: string) => void;
    connect: (sessionId: number) => Promise<void>;
    disconnect: () => void;
}

const ChatContext = createContext<ChatContextType | undefined>(undefined);

interface ChatProviderProps {
    children: ReactNode;
}

/* ---------------- utils ---------------- */

function toIso(ts?: any): string {
    if (!ts) return new Date().toISOString();
    if (typeof ts === "string") return ts;
    try {
        return new Date(ts).toISOString();
    } catch {
        return new Date().toISOString();
    }
}

function toMs(iso: string): number {
    const t = new Date(iso).getTime();
    return Number.isFinite(t) ? t : Date.now();
}

/**
 * ✅ 중복 판정 규칙
 * - ENTER / LEAVE: 같은 유저, 같은 타입, 같은 세션에서
 *   "1초 이내"에 완전히 동일한 이벤트만 중복으로 판단
 * - 재입장은 허용되어야 하므로 timestamp 없는 중복 제거 ❌
 */
function isDuplicateMessage(prev: Message[], next: Message): boolean {
    const recent = prev.slice(Math.max(0, prev.length - 50));
    const nextTs = toMs(next.timestamp);

    for (const m of recent) {
        // system ↔ system
        if (isSystemMessage(m) && isSystemMessage(next)) {
            if (m.type !== next.type) continue;
            if (m.sessionId !== next.sessionId) continue;
            if ((m.userId ?? null) !== (next.userId ?? null)) continue;

            const dt = Math.abs(toMs(m.timestamp) - nextTs);
            if (dt < 1000) return true;
        }

        // chat ↔ chat
        if (!isSystemMessage(m) && !isSystemMessage(next)) {
            if (m.sessionId !== next.sessionId) continue;
            if (m.userId !== next.userId) continue;
            if (m.content !== next.content) continue;

            const dt = Math.abs(toMs(m.timestamp) - nextTs);
            if (dt < 1000) return true;
        }
    }

    return false;
}

/* ---------------- Provider ---------------- */

export function ChatProvider({ children }: ChatProviderProps) {
    const [messages, setMessages] = useState<Message[]>([]);
    const [participants, setParticipants] = useState<ChatParticipant[]>([]);
    const [isConnected, setIsConnected] = useState(false);

    /**
     * ✅ nicknameMap은 "기억 장치"
     * - ENTER / TALK에서 한 번이라도 nickname 알면 절대 잃지 않음
     * - 늦게 입장한 사람에게 participants(userId[])만 와도 복원 가능
     */
    const nicknameMapRef = useRef<Map<number, string>>(new Map());
    const messagesRef = useRef<Message[]>([]);

    useEffect(() => {
        messagesRef.current = messages;
    }, [messages]);

    useEffect(() => {
        const map = new Map<number, string>();
        participants.forEach((p) => map.set(p.userId, p.nickname));
        nicknameMapRef.current = map;
    }, [participants]);

    useEffect(() => {
        /* 연결 상태 */
        const handleConnectionChange = (connected: boolean) => {
            setIsConnected(connected);
        };

        /* 메시지 수신 */
        const handleChatMessage = (data: any) => {
            let nextMsg: Message;

            if (data?.type) {
                nextMsg = {
                    type: data.type,
                    sessionId: data.sessionId || 0,
                    userId: data.userId ?? null,
                    nickname: data.nickname || "System",
                    participants: data.participants ?? null,
                    timestamp: toIso(data.timestamp),
                    content: data.content, // ✅ TOPIC_UPDATE, QUESTION_UPDATE를 위한 content 필드
                } as SystemMessage;
            } else {
                nextMsg = {
                    sessionId: data.sessionId || 0,
                    userId: data.userId || 0,
                    nickname: data.nickname || "Unknown",
                    content: data.content || "",
                    timestamp: toIso(data.timestamp),
                } as ChatMessage;
            }

            /* ✅ nickname 수집 */
            if (isSystemMessage(nextMsg)) {
                if (
                    nextMsg.type === "ENTER" &&
                    nextMsg.userId != null &&
                    nextMsg.nickname
                ) {
                    nicknameMapRef.current.set(nextMsg.userId, nextMsg.nickname);
                }
                if (nextMsg.type === "LEAVE" && nextMsg.userId != null) {
                    // LEAVE 시 즉시 제거하지 않음 (재입장 대비)
                }
            } else {
                if (
                    nextMsg.userId &&
                    nextMsg.nickname &&
                    nextMsg.nickname !== "Unknown"
                ) {
                    nicknameMapRef.current.set(nextMsg.userId, nextMsg.nickname);
                }
            }

            /* ✅ 메시지 append (재입장 ENTER 허용) */
            setMessages((prev) => {
                if (isDuplicateMessage(prev, nextMsg)) return prev;
                const merged = [...prev, nextMsg];
                messagesRef.current = merged;
                return merged;
            });

            /* ✅ 참가자 동기화 */
            if (isSystemMessage(nextMsg)) {
                const participantsData = nextMsg.participants;

                // 1) 서버가 participants 전체를 내려주는 경우 (최우선 신뢰)
                if (participantsData) {
                    // Map 형태인 경우 (새로운 형식: {userId: nickname})
                    // JSON 직렬화된 Map은 일반 객체로 변환되므로, Array가 아니고 객체인지 확인
                    if (!Array.isArray(participantsData) && typeof participantsData === 'object') {
                        // 객체의 값이 문자열인지 확인 (nickname이 문자열이면 Map 형식)
                        const firstEntry = Object.entries(participantsData)[0];
                        if (firstEntry && typeof firstEntry[1] === 'string') {
                            setParticipants(
                                Object.entries(participantsData).map(([userId, nickname]) => ({
                                    userId: Number(userId),
                                    nickname: nickname as string,
                                }))
                            );
                            return;
                        }
                    }
                    // Array 형태인 경우 (하위 호환성: [userId, userId, ...])
                    if (Array.isArray(participantsData) && participantsData.length > 0) {
                        setParticipants(
                            participantsData.map((userId) => ({
                                userId,
                                nickname:
                                    nicknameMapRef.current.get(userId) ?? `사용자 ${userId}`,
                            }))
                        );
                        return;
                    }
                }

                // 2) ENTER
                if (nextMsg.type === "ENTER" && nextMsg.userId != null) {
                    const uid = nextMsg.userId;
                    const nick =
                        nicknameMapRef.current.get(uid) ??
                        nextMsg.nickname ??
                        `사용자 ${uid}`;

                    setParticipants((prev) => {
                        const exists = prev.some((p) => p.userId === uid);
                        if (exists) {
                            return prev.map((p) =>
                                p.userId === uid ? { userId: uid, nickname: nick } : p
                            );
                        }
                        return [...prev, { userId: uid, nickname: nick }];
                    });
                    return;
                }

                // 3) LEAVE
                if (nextMsg.type === "LEAVE" && nextMsg.userId != null) {
                    setParticipants((prev) =>
                        prev.filter((p) => p.userId !== nextMsg.userId)
                    );
                    return;
                }

                // 4) END
                if (nextMsg.type === "END") {
                    setParticipants([]);
                    return;
                }
            }
        };

        webrtcService.onChatMessage(handleChatMessage);
        webrtcService.onConnectionChange(handleConnectionChange);

        return () => {
            // webrtcService가 싱글톤이라 콜백 제거 안 함
        };
    }, []);

    /* 외부 API */

    const connect = async (_sessionId: number): Promise<void> => {
        setMessages([]);
        messagesRef.current = [];
        setParticipants([]);
        nicknameMapRef.current = new Map();
    };

    const disconnect = (): void => {
        setMessages([]);
        messagesRef.current = [];
        setParticipants([]);
        nicknameMapRef.current = new Map();
        setIsConnected(false);
    };

    const sendMessage = (content: string): void => {
        webrtcService.sendChatMessage(content);
    };

    const value = useMemo(
        () => ({ messages, participants, isConnected, sendMessage, connect, disconnect }),
        [messages, participants, isConnected]
    );

    return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}

export function useChat() {
    const context = useContext(ChatContext);
    if (!context) {
        throw new Error("useChat must be used within a ChatProvider");
    }
    return context;
}
