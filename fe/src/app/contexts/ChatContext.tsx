/**
 * STOMP 채팅 Context
 * ✅ 안정화 포인트
 * 1) 재입장 ENTER가 중복으로 막히지 않도록 SystemMessage도 timestamp 기반 중복만 차단
 * 2) nicknameMap을 ref로 유지해서 늦게 들어온 사람도 최대한 nickname을 복원
 * 3) connect(sessionId) 호출 시 "세션 기준"으로 상태 초기화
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
 * ✅ 중복판정:
 * - SystemMessage: (type, sessionId, userId)가 같고 timestamp가 1초 이내면 중복
 *   → 재입장/재접속은 timestamp가 달라서 살아남음
 * - ChatMessage: (sessionId, userId, content) + timestamp 1초 이내면 중복
 */
function isDuplicateMessage(prev: Message[], next: Message): boolean {
    const recent = prev.slice(Math.max(0, prev.length - 80));
    const nextTs = toMs(next.timestamp);

    for (const m of recent) {
        if (isSystemMessage(m) && isSystemMessage(next)) {
            if (m.type !== next.type) continue;
            if (m.sessionId !== next.sessionId) continue;
            if ((m.userId ?? null) !== (next.userId ?? null)) continue;

            const dt = Math.abs(toMs(m.timestamp) - nextTs);
            if (dt < 1000) return true;
        }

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

export function ChatProvider({ children }: ChatProviderProps) {
    const [messages, setMessages] = useState<Message[]>([]);
    const [participants, setParticipants] = useState<ChatParticipant[]>([]);
    const [isConnected, setIsConnected] = useState(false);

    // ✅ 최신 상태 접근을 위한 ref
    const messagesRef = useRef<Message[]>([]);
    const nicknameMapRef = useRef<Map<number, string>>(new Map());

    // ✅ "현재 보고 있는 세션" (재입장 시 connect(sessionId)로 갱신)
    const sessionKeyRef = useRef<number | null>(null);

    useEffect(() => {
        messagesRef.current = messages;
    }, [messages]);

    useEffect(() => {
        const map = new Map<number, string>();
        participants.forEach((p) => map.set(p.userId, p.nickname));
        nicknameMapRef.current = map;
    }, [participants]);

    useEffect(() => {
        const handleConnectionChange = (connected: boolean) => {
            setIsConnected(connected);
        };

        const handleChatMessage = (data: any) => {
            // ✅ 세션이 정해지기 전(=connect 호출 전)에 들어오는 메시지가 있으면 그냥 통과시키되,
            // sessionId가 들어오면 해당 세션으로 자동 고정해도 되지만,
            // 우리 흐름에서는 InterviewRoomPage에서 connect(sessionId)를 먼저 호출하므로 큰 문제 없음.

            let nextMsg: Message;

            if (data?.type) {
                nextMsg = {
                    type: data.type,
                    sessionId: data.sessionId || 0,
                    userId: data.userId ?? null,
                    nickname: data.nickname || "System",
                    participants: data.participants ?? null,
                    timestamp: toIso(data.timestamp),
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

            // ✅ 현재 세션과 다른 메시지는 버림 (재입장/세션 전환 안정화)
            if (sessionKeyRef.current != null && nextMsg.sessionId && nextMsg.sessionId !== sessionKeyRef.current) {
                return;
            }

            // nicknameMap 업데이트 (최대한 많이 캐치)
            if (isSystemMessage(nextMsg)) {
                if (nextMsg.type === "ENTER" && nextMsg.userId != null && nextMsg.nickname) {
                    nicknameMapRef.current.set(nextMsg.userId, nextMsg.nickname);
                }
                if (nextMsg.type === "LEAVE" && nextMsg.userId != null) {
                    nicknameMapRef.current.delete(nextMsg.userId);
                }
            } else {
                if (nextMsg.userId && nextMsg.nickname && nextMsg.nickname !== "Unknown") {
                    nicknameMapRef.current.set(nextMsg.userId, nextMsg.nickname);
                }
            }

            // messages append (중복 방지)
            setMessages((prev) => {
                if (isDuplicateMessage(prev, nextMsg)) return prev;
                const merged = [...prev, nextMsg];
                messagesRef.current = merged;
                return merged;
            });

            // participants 동기화
            if (isSystemMessage(nextMsg)) {
                const list: number[] | null = Array.isArray(nextMsg.participants) ? nextMsg.participants : null;

                if (list && list.length > 0) {
                    setParticipants(() =>
                        list.map((userId) => {
                            const nick = nicknameMapRef.current.get(userId);
                            return { userId, nickname: nick ?? `사용자 ${userId}` };
                        })
                    );
                    return;
                }

                // 안전망: participants가 없어도 ENTER/LEAVE 반영
                if (nextMsg.type === "ENTER" && nextMsg.userId != null) {
                    setParticipants((prev) => {
                        const exists = prev.some((p) => p.userId === nextMsg.userId);
                        const nickname =
                            nicknameMapRef.current.get(nextMsg.userId!) ??
                            nextMsg.nickname ??
                            `사용자 ${nextMsg.userId}`;
                        if (exists) {
                            return prev.map((p) => (p.userId === nextMsg.userId ? { userId: p.userId, nickname } : p));
                        }
                        return [...prev, { userId: nextMsg.userId!, nickname }];
                    });
                    return;
                }

                if (nextMsg.type === "LEAVE" && nextMsg.userId != null) {
                    setParticipants((prev) => prev.filter((p) => p.userId !== nextMsg.userId));
                    return;
                }

                if (nextMsg.type === "END") {
                    // END면 정리
                    setParticipants([]);
                    return;
                }
            }
        };

        webrtcService.onChatMessage(handleChatMessage);
        webrtcService.onConnectionChange(handleConnectionChange);

        return () => {
            // webrtcService가 "removeListener"를 제공하지 않으므로 noop으로 덮어써서 유출 방지
            webrtcService.onChatMessage(() => {});
            webrtcService.onConnectionChange(() => {});
        };
    }, []);

    const connect = async (sessionId: number): Promise<void> => {
        sessionKeyRef.current = sessionId;
        setMessages([]);
        messagesRef.current = [];
        setParticipants([]);
        nicknameMapRef.current = new Map();
    };

    const disconnect = (): void => {
        sessionKeyRef.current = null;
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
    if (!context) throw new Error("useChat must be used within a ChatProvider");
    return context;
}
