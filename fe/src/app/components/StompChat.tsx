/**
 * STOMP 기반 채팅 컴포넌트
 * CHAT_API.md 스펙에 따른 실시간 채팅 UI
 */

import { useState, useEffect, useRef } from "react";
import { Card } from "@/app/components/ui/card";
import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/input";
import { Avatar, AvatarFallback } from "@/app/components/ui/avatar";
import { ScrollArea } from "@/app/components/ui/scroll-area";
import { Badge } from "@/app/components/ui/badge";
import { Send, X, Users as UsersIcon, AlertCircle } from "lucide-react";
import { useChat } from "@/app/contexts/ChatContext";
import { isSystemMessage, isChatMessage, SystemMessage } from "@/types/chat";
import { useAuth } from "@/app/contexts/AuthContext";

interface StompChatProps {
    onClose: () => void;
    sessionId: number;
}

/**
 * STOMP 기반 채팅 컴포넌트
 */
export function StompChat({ onClose, sessionId }: StompChatProps) {
    const { user } = useAuth();
    const { messages, participants, isConnected, sendMessage, connect } = useChat();
    const [newMessage, setNewMessage] = useState("");
    const scrollRef = useRef<HTMLDivElement>(null);

    // 세션 연결은 webrtcService에서 처리하므로 여기서는 연결하지 않음
    // webrtcService.joinRoom()이 호출되면 자동으로 채팅 연결됨
    // useEffect(() => {
    //     if (sessionId) {
    //         connect(sessionId).catch((error) => {
    //             console.error('Failed to connect to chat:', error);
    //         });
    //     }
    // }, [sessionId]);

    // 자동 스크롤 (HTML과 동일한 로직)
    useEffect(() => {
        if (scrollRef.current) {
            // 스크롤을 맨 아래로 이동
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [messages]);

    // 메시지 전송 후에도 스크롤 내리기
    useEffect(() => {
        if (scrollRef.current) {
            // 약간의 지연을 두어 DOM 업데이트 후 스크롤
            setTimeout(() => {
                if (scrollRef.current) {
                    scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
                }
            }, 100);
        }
    }, [messages.length]);

    const handleSendMessage = () => {
        if (!newMessage.trim() || !isConnected) return;
        sendMessage(newMessage);
        setNewMessage("");
    };

    const handleKeyPress = (e: React.KeyboardEvent) => {
        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            handleSendMessage();
        }
    };

    /**
     * SystemMessage 렌더링
     */
    const renderSystemMessage = (msg: SystemMessage) => {
        const isError = msg.type === 'ERROR';
        const isEnter = msg.type === 'ENTER';
        const isLeave = msg.type === 'LEAVE';

        return (
            <div className="text-center my-2">
                <span className={`text-xs px-3 py-1 rounded-full inline-flex items-center gap-1 ${isError
                        ? "text-red-400 bg-red-900/30"
                        : "text-gray-400 bg-gray-700"
                    }`}>
                    {isError && <AlertCircle className="size-3" />}
                    {isEnter && `${msg.nickname}님이 입장했습니다.`}
                    {isLeave && `${msg.nickname}님이 퇴장했습니다.`}
                    {isError && msg.nickname}
                </span>
            </div>
        );
    };

    return (
        <Card className="h-full flex flex-col bg-gray-800 rounded-2xl border-0 shadow-xl">
            {/* Header */}
            <div className="flex items-center justify-between p-4 border-b border-gray-700 flex-shrink-0">
                <div className="flex items-center gap-2">
                    <h3 className="font-bold text-lg text-white">채팅</h3>
                    <Badge
                        variant={isConnected ? "default" : "secondary"}
                        className={isConnected ? "bg-green-600" : "bg-gray-600"}
                    >
                        {isConnected ? "연결됨" : "연결 안 됨"}
                    </Badge>
                </div>
                <Button
                    variant="ghost"
                    size="sm"
                    onClick={onClose}
                    className="text-gray-300 hover:text-white hover:bg-gray-700"
                >
                    <X className="size-4" />
                </Button>
            </div>

            {/* Participants Section */}
            <div className="px-3 py-2 border-b border-gray-700 bg-gray-750 flex-shrink-0">
                <div className="flex items-center gap-1.5 mb-2">
                    <UsersIcon className="size-3 text-gray-400" />
                    <h4 className="font-semibold text-xs text-gray-300">
                        참여자 ({participants.length}/4명)
                    </h4>
                </div>
                <div className="flex flex-wrap gap-2">
                    {participants.map((userId) => {
                        // ENTER/LEAVE 메시지에서 닉네임 찾기
                        // userId는 number이므로 타입 변환 주의
                        const enterMessage = messages.find(
                            (msg) => isSystemMessage(msg) && msg.type === 'ENTER' && 
                            (msg.userId === userId || msg.userId === Number(userId) || String(msg.userId) === String(userId))
                        );
                        const nickname = enterMessage?.nickname || `사용자 ${userId}`;
                        
                        return (
                            <Badge
                                key={userId}
                                variant="outline"
                                className="text-xs border-gray-600 text-gray-300"
                            >
                                {nickname}
                            </Badge>
                        );
                    })}
                </div>
            </div>

            {/* Messages */}
            <div className="flex-1 min-h-0 overflow-hidden">
                <ScrollArea className="h-full">
                    <div className="p-4 space-y-4" ref={scrollRef}>
                        {messages.map((msg, index) => (
                            <div key={index}>
                                {isSystemMessage(msg) ? (
                                    renderSystemMessage(msg)
                                ) : isChatMessage(msg) ? (
                                    // 일반 채팅 메시지
                                    <div
                                        className={`flex gap-2 ${msg.userId === user?.id ? "flex-row-reverse" : ""
                                            }`}
                                    >
                                        <Avatar className="size-8 flex-shrink-0">
                                            <AvatarFallback className="text-xs">
                                                {msg.nickname.charAt(0)}
                                            </AvatarFallback>
                                        </Avatar>
                                        <div
                                            className={`flex flex-col ${msg.userId === user?.id ? "items-end" : "items-start"
                                                }`}
                                        >
                                            <div className="flex items-center gap-2 mb-1">
                                                <span className="text-xs font-medium text-gray-300">
                                                    {msg.nickname}
                                                </span>
                                                <span className="text-xs text-gray-500">
                                                    {new Date(msg.timestamp).toLocaleTimeString('ko-KR', {
                                                        hour: '2-digit',
                                                        minute: '2-digit',
                                                    })}
                                                </span>
                                            </div>
                                            <div
                                                className={`px-3 py-2 rounded-lg max-w-xs ${msg.userId === user?.id
                                                        ? "bg-blue-600 text-white"
                                                        : "bg-gray-700 text-gray-100"
                                                    }`}
                                            >
                                                <p className="text-sm whitespace-pre-wrap break-words">
                                                    {msg.content}
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                ) : null}
                            </div>
                        ))}
                    </div>
                </ScrollArea>
            </div>

            {/* Input */}
            <div className="p-4 border-t border-gray-700">
                <div className="flex gap-2">
                    <Input
                        placeholder="메시지를 입력하세요..."
                        value={newMessage}
                        onChange={(e) => setNewMessage(e.target.value)}
                        onKeyPress={handleKeyPress}
                        disabled={!isConnected}
                        className="bg-gray-700 border-gray-600 text-white placeholder:text-gray-400 focus-visible:ring-blue-500"
                    />
                    <Button
                        onClick={handleSendMessage}
                        disabled={!isConnected}
                        className="gap-2"
                    >
                        <Send className="size-4" />
                    </Button>
                </div>
            </div>
        </Card>
    );
}
