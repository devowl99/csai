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
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const scrollContainerRef = useRef<HTMLDivElement>(null);

    // 세션 연결은 webrtcService에서 처리하므로 여기서는 연결하지 않음
    // webrtcService.joinRoom()이 호출되면 자동으로 채팅 연결됨
    // useEffect(() => {
    //     if (sessionId) {
    //         connect(sessionId).catch((error) => {
    //             console.error('Failed to connect to chat:', error);
    //         });
    //     }
    // }, [sessionId]);

    // 컴포넌트가 마운트될 때 (채팅창이 열릴 때) 처음부터 맨 아래 위치에서 시작
    useEffect(() => {
        const timeoutId = setTimeout(() => {
            // ScrollArea의 Viewport를 찾아서 scrollTop을 최대값으로 설정
            if (scrollContainerRef.current) {
                const viewport = scrollContainerRef.current.querySelector('[data-slot="scroll-area-viewport"]') as HTMLElement;
                if (viewport) {
                    viewport.scrollTop = viewport.scrollHeight;
                }
            }
        }, 50); // 짧은 지연으로 DOM 렌더링 완료 보장

        return () => clearTimeout(timeoutId);
    }, []); // 마운트 시 한 번만 실행

    // 새 메시지가 올 때마다 부드럽게 스크롤을 맨 아래로 이동
    useEffect(() => {
        // DOM 업데이트 후 스크롤 (약간의 지연을 두어 렌더링 완료 보장)
        const timeoutId = setTimeout(() => {
            if (messagesEndRef.current) {
                messagesEndRef.current.scrollIntoView({ behavior: 'smooth' }); // 부드럽게 이동
            }
        }, 100);

        return () => clearTimeout(timeoutId);
    }, [messages]);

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
        // 녹음 상태 메시지는 채팅창에 표시하지 않음 (백그라운드 동기화용)
        if (msg.type === 'RECORDING_START' || msg.type === 'RECORDING_STOP' || msg.type === 'RECORDING_STOPPING') {
            return null;
        }

        const isError = msg.type === 'ERROR';
        const isEnter = msg.type === 'ENTER';
        const isLeave = msg.type === 'LEAVE';
        const isTopicUpdate = msg.type === 'TOPIC_UPDATE';
        const isQuestionUpdate = msg.type === 'QUESTION_UPDATE';

        return (
            <div className="text-center my-2">
                <span className={`text-xs px-3 py-1 rounded-full inline-flex items-center gap-1 ${isError
                    ? "text-red-400 bg-red-900/30"
                    : isTopicUpdate
                    ? "text-red-400 bg-red-900/30"
                    : isQuestionUpdate
                    ? "text-blue-400 bg-blue-900/30"
                    : "text-gray-400 bg-gray-700"
                }`}>
                    {isError && <AlertCircle className="size-3" />}
                    {isEnter && `${msg.nickname}님이 입장했습니다.`}
                    {isLeave && `${msg.nickname}님이 퇴장했습니다.`}
                    {isError && msg.nickname}
                    {isTopicUpdate && `새로운 스터디 주제가 생성되었습니다.`}
                    {isQuestionUpdate && `새로운 면접 질문이 생성되었습니다.`}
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
                    {participants.map((participant) => (
                        <Badge
                            key={participant.userId}
                            variant="outline"
                            className="text-xs border-gray-600 text-gray-300"
                        >
                            {participant.nickname}
                        </Badge>
                    ))}
                </div>
            </div>

            {/* Messages */}
            <div ref={scrollContainerRef} className="flex-1 min-h-0 overflow-hidden">
                <ScrollArea className="h-full">
                    <div className="p-4 space-y-4">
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
                        {/* 스크롤 앵커: 이 요소로 스크롤이 이동됨 */}
                        <div ref={messagesEndRef} />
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
