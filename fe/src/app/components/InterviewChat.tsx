import { useState } from "react";
import { Card } from "@/app/components/ui/card";
import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/input";
import { Avatar, AvatarFallback } from "@/app/components/ui/avatar";
import { ScrollArea } from "@/app/components/ui/scroll-area";
import { Badge } from "@/app/components/ui/badge";
import { Send, X, Bot, Sparkles, Users as UsersIcon, Crown } from "lucide-react";
import { Participant } from "@/app/components/VideoParticipant";

interface ChatMessage {
  id: string;
  sender: string;
  message: string;
  timestamp: string;
  isSystem?: boolean;
  isAI?: boolean;
  topics?: string[];
  questions?: string[];
}

interface InterviewChatProps {
  onClose: () => void;
  participants: Participant[];
}

const MOCK_MESSAGES: ChatMessage[] = [
  {
    id: "1",
    sender: "시스템",
    message: "면접 세션이 시작되었습니다.",
    timestamp: "14:00",
    isSystem: true,
  },
  {
    id: "3",
    sender: "김철수",
    message: "안녕하세요! 잘 부탁드립니다.",
    timestamp: "14:01",
  },
  {
    id: "4",
    sender: "이영희",
    message: "네, 반갑습니다!",
    timestamp: "14:01",
  },
];

export function InterviewChat({ onClose, participants }: InterviewChatProps) {
  const [messages, setMessages] = useState<ChatMessage[]>(MOCK_MESSAGES);
  const [newMessage, setNewMessage] = useState("");

  const handleSendMessage = () => {
    if (!newMessage.trim()) return;

    const message: ChatMessage = {
      id: Date.now().toString(),
      sender: "나",
      message: newMessage,
      timestamp: new Date().toLocaleTimeString("ko-KR", {
        hour: "2-digit",
        minute: "2-digit",
      }),
    };

    setMessages([...messages, message]);
    setNewMessage("");
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  return (
    <Card className="h-full flex flex-col bg-gray-800 rounded-2xl border-0 shadow-xl">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-gray-700 flex-shrink-0">
        <h3 className="font-bold text-lg text-white">채팅</h3>
        <Button variant="ghost" size="sm" onClick={onClose} className="text-gray-300 hover:text-white hover:bg-gray-700">
          <X className="size-4" />
        </Button>
      </div>

      {/* Participants Section */}
      <div className="px-3 py-2 border-b border-gray-700 bg-gray-750 flex-shrink-0">
        <div className="flex items-center gap-1.5 mb-2">
          <UsersIcon className="size-3 text-gray-400" />
          <h4 className="font-semibold text-xs text-gray-300">참여자 ({participants.length}명)</h4>
        </div>
        <div className="space-y-1.5">
          {participants.map((participant, index) => (
            <div key={participant.id} className="flex items-center gap-1.5">
              <Avatar className="size-6">
                <AvatarFallback className="text-[10px] bg-blue-600 text-white">
                  {participant.name.charAt(0)}
                </AvatarFallback>
              </Avatar>
              <span className="text-xs text-gray-200">{participant.name}</span>
              {index === 0 && <Crown className="size-2.5 text-yellow-500" />}
              {index === 0 && (
                <Badge variant="outline" className="text-[10px] px-1 py-0 h-4 ml-auto border-gray-600 text-gray-300">
                  방장
                </Badge>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 min-h-0 overflow-hidden">
        <ScrollArea className="h-full">
          <div className="p-4 space-y-4">
            {messages.map((msg) => (
              <div key={msg.id}>
                {msg.isSystem ? (
                  <div className="text-center">
                    <span className="text-xs text-gray-400 bg-gray-700 px-3 py-1 rounded-full">
                      {msg.message}
                    </span>
                  </div>
                ) : msg.isAI ? (
                  // AI Message with Topics and Questions
                  <div className="flex gap-2">
                    <div className="size-8 flex-shrink-0 bg-gradient-to-br from-purple-500 to-blue-500 rounded-full flex items-center justify-center">
                      <Bot className="size-4 text-white" />
                    </div>
                    <div className="flex flex-col flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-xs font-medium text-purple-400">
                          {msg.sender}
                        </span>
                        <Sparkles className="size-3 text-purple-400" />
                        <span className="text-xs text-gray-500">
                          {msg.timestamp}
                        </span>
                      </div>
                      
                      {/* AI Message */}
                      <div className="px-4 py-3 rounded-lg bg-gradient-to-br from-purple-900/30 to-blue-900/30 border border-purple-700/50">
                        <p className="text-sm text-gray-200 mb-3">
                          {msg.message}
                        </p>

                        {/* Topics Section */}
                        {msg.topics && msg.topics.length > 0 && (
                          <div className="mb-3">
                            <div className="flex items-center gap-1 mb-2">
                              <Sparkles className="size-3 text-purple-400" />
                              <span className="text-xs font-semibold text-purple-400">
                                추천 면접 주제
                              </span>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              {msg.topics.map((topic, idx) => (
                                <span
                                  key={idx}
                                  className="text-xs px-2 py-1 bg-gray-700 border border-purple-600/50 text-purple-300 rounded-md"
                                >
                                  {topic}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Questions Section */}
                        {msg.questions && msg.questions.length > 0 && (
                          <div>
                            <div className="flex items-center gap-1 mb-2">
                              <Sparkles className="size-3 text-blue-400" />
                              <span className="text-xs font-semibold text-blue-400">
                                추천 질문 리스트
                              </span>
                            </div>
                            <ul className="space-y-1.5">
                              {msg.questions.map((question, idx) => (
                                <li
                                  key={idx}
                                  className="text-xs text-gray-300 flex items-start gap-2"
                                >
                                  <span className="text-blue-400 font-bold flex-shrink-0">
                                    Q{idx + 1}.
                                  </span>
                                  <span>{question}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ) : (
                  // Regular User Message
                  <div
                    className={`flex gap-2 ${
                      msg.sender === "나" ? "flex-row-reverse" : ""
                    }`}
                  >
                    <Avatar className="size-8 flex-shrink-0">
                      <AvatarFallback className="text-xs">
                        {msg.sender.charAt(0)}
                      </AvatarFallback>
                    </Avatar>
                    <div
                      className={`flex flex-col ${
                        msg.sender === "나" ? "items-end" : "items-start"
                      }`}
                    >
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-xs font-medium text-gray-300">
                          {msg.sender}
                        </span>
                        <span className="text-xs text-gray-500">
                          {msg.timestamp}
                        </span>
                      </div>
                      <div
                        className={`px-3 py-2 rounded-lg max-w-xs ${
                          msg.sender === "나"
                            ? "bg-blue-600 text-white"
                            : "bg-gray-700 text-gray-100"
                        }`}
                      >
                        <p className="text-sm whitespace-pre-wrap break-words">
                          {msg.message}
                        </p>
                      </div>
                    </div>
                  </div>
                )}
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
            className="bg-gray-700 border-gray-600 text-white placeholder:text-gray-400 focus-visible:ring-blue-500"
          />
          <Button onClick={handleSendMessage} className="gap-2">
            <Send className="size-4" />
          </Button>
        </div>
      </div>
    </Card>
  );
}