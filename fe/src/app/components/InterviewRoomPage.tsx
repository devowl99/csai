import { useState, useEffect, useRef } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "@/app/contexts/AuthContext";
import { VideoParticipant, Participant } from "@/app/components/VideoParticipant";
import { StompChat } from "@/app/components/StompChat";
import { SessionEndDialog } from "@/app/components/SessionEndDialog";
import { Badge } from "@/app/components/ui/badge";
import { Button } from "@/app/components/ui/button";
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  Circle,
  Square,
  PhoneOff,
  MessageSquare,
  Settings,
  X,
  Sparkles,
  HelpCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useNavigation } from "@/app/contexts/NavigationContext";
import { useGroups } from "@/app/contexts/GroupContext";
import { useChat } from "@/app/contexts/ChatContext";
import { useWebRTC } from "@/app/contexts/WebRTCContext";
import { Message, isSystemMessage } from "@/types/chat";

import { groupService } from "@/services/groupService";
import { aiService } from "@/services/aiService";
import { sessionService } from "@/services/sessionService";
import { webrtcService } from "@/services/webrtcService";
import { ActiveSessionResponse } from "@/types/backend";

export function InterviewRoomPage() {
  const { isLoggedIn, user } = useAuth();
  const { navigateTo } = useNavigation();
  const { getGroup } = useGroups();

  const { messages, participants: chatParticipants, connect: chatConnect, disconnect: chatDisconnect } = useChat();

  const { groupId } = useParams<{ groupId: string }>();
  const [searchParams] = useSearchParams();
  const sessionIdFromUrl = searchParams.get("sessionId");

  const [participants, setParticipants] = useState<Participant[]>([]);
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOn, setIsVideoOn] = useState(true);
  const [isRecording, setIsRecording] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isEndDialogOpen, setIsEndDialogOpen] = useState(false);
  const [activeSession, setActiveSession] = useState<ActiveSessionResponse | null>(null);
  const [currentSessionId, setCurrentSessionId] = useState<number | null>(null);

  const [groupDetail, setGroupDetail] = useState<any>(null);

  const currentUserIdStr = user?.id?.toString() || (user?.id ? String(user?.id) : "");

  const {
    joinRoom,
    leaveRoom,
    localStream,
    remoteStreams,
    toggleAudio: rtcToggleAudio,
    toggleVideo: rtcToggleVideo,
  } = useWebRTC();

  // 안정적인 참조
  const joinRoomRef = useRef(joinRoom);
  const leaveRoomRef = useRef(leaveRoom);
  useEffect(() => {
    joinRoomRef.current = joinRoom;
    leaveRoomRef.current = leaveRoom;
  }, [joinRoom, leaveRoom]);

  // ✅ 같은 sessionId로 join 중복 방지
  const joinedSessionRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isLoggedIn) {
      alert("로그인이 필요합니다.");
      navigateTo("home");
    }
  }, [isLoggedIn, navigateTo]);

  const group = groupId ? getGroup(groupId) : undefined;

  // Load group detail + active session
  useEffect(() => {
    const loadData = async () => {
      if (!groupId) return;

      try {
        const [detail, sessionData] = await Promise.all([
          groupService.getGroupDetail(groupId),
          sessionService.getActiveSession(Number(groupId)),
        ]);

        setGroupDetail(detail);

        if (user) {
          const userIdStr = String(user.id);
          setParticipants([
            {
              id: userIdStr,
              name: user.nickname || "나",
              role: detail.members.find((m: any) => m.id === userIdStr)?.role === "leader" ? "interviewer" : "interviewee",
              isMuted: false,
              isVideoOn: true,
              isSpeaking: false,
            },
          ]);
        } else {
          setParticipants([]);
        }

        if (sessionData) {
          setActiveSession(sessionData);
          setCurrentSessionId(sessionData.sessionId);
        } else if (sessionIdFromUrl) {
          setCurrentSessionId(Number(sessionIdFromUrl));
        }
      } catch (error) {
        console.error("Failed to load group data:", error);
      }
    };

    loadData();
  }, [groupId, sessionIdFromUrl, user]);

  // ✅ join flow (중요)
  useEffect(() => {
    const sessionId = currentSessionId || (sessionIdFromUrl ? Number(sessionIdFromUrl) : null);
    if (!sessionId) return;

    // 이미 같은 세션 join 했다면 무시
    if (joinedSessionRef.current === sessionId) return;
    joinedSessionRef.current = sessionId;

    (async () => {
      // ✅ 재입장/세션전환 시 ChatContext를 먼저 초기화해야 ENTER가 정상적으로 보이고,
      // nicknameMap도 깨끗하게 다시 쌓임
      await chatConnect(sessionId);

      console.log("[InterviewRoomPage] Joining room with sessionId:", sessionId);
      await joinRoomRef.current(sessionId.toString());
    })();

    return () => {
      // cleanup: leaveRoom만 (chatDisconnect는 END/명시적 나가기에서 처리)
      leaveRoomRef.current();
      joinedSessionRef.current = null;
    };
  }, [currentSessionId, sessionIdFromUrl, chatConnect]);

  /**
   * ✅ 닉네임 보정(reconcile)
   * - groupDetail.members(id/name)
   * - chatParticipants(userId/nickname)
   * - ENTER 메시지(nickname)
   */
  useEffect(() => {
    if (!groupDetail) return;

    const nameMap = new Map<string, string>();

    groupDetail.members?.forEach((m: any) => {
      if (m?.id && m?.name) nameMap.set(String(m.id), String(m.name));
    });

    chatParticipants.forEach((p) => {
      if (p.userId && p.nickname) nameMap.set(String(p.userId), p.nickname);
    });

    messages.forEach((msg: any) => {
      if (msg?.type === "ENTER" && msg?.userId != null && msg?.nickname) {
        nameMap.set(String(msg.userId), msg.nickname);
      }
    });

    setParticipants((prev) =>
        prev.map((p) => {
          const resolved = nameMap.get(p.id);
          if (!resolved) return p;
          if (p.name === resolved) return p;
          return { ...p, name: resolved };
        })
    );
  }, [groupDetail, chatParticipants, messages]);

  // ✅ LiveKit 참가자 이벤트 처리
  useEffect(() => {
    const participantNicknameMap = new Map<number, string>();
    chatParticipants.forEach((p) => {
      participantNicknameMap.set(p.userId, p.nickname);
    });

    const handleParticipantConnected = (participantIdentity: string, participantName: string) => {
      if (participantIdentity === currentUserIdStr) return;

      const userId = Number(participantIdentity);

      const fromGroup =
          groupDetail?.members?.find((m: any) => String(m.id) === String(participantIdentity))?.name ?? null;

      const fromEnter =
          messages.find(
              (msg: Message) =>
                  isSystemMessage(msg) &&
                  msg.type === "ENTER" &&
                  (String(msg.userId) === participantIdentity || msg.userId === userId)
          )?.nickname ?? null;

      const nickname =
          fromGroup ||
          participantNicknameMap.get(userId) ||
          fromEnter ||
          participantName ||
          participantIdentity;

      setParticipants((prev) => {
        if (prev.find((p) => p.id === participantIdentity)) return prev;
        return [
          ...prev,
          {
            id: participantIdentity,
            name: nickname,
            role: "interviewee",
            isMuted: false,
            isVideoOn: true,
            isSpeaking: false,
          },
        ];
      });
    };

    const handleParticipantDisconnected = (participantIdentity: string) => {
      setParticipants((prev) => prev.filter((p) => p.id !== participantIdentity));
    };

    const handleParticipantStateChanged = (participantIdentity: string, muted: boolean, videoOn: boolean) => {
      setParticipants((prev) =>
          prev.map((p) => (p.id === participantIdentity ? { ...p, isMuted: muted, isVideoOn: videoOn } : p))
      );
    };

    webrtcService.onParticipantConnected(handleParticipantConnected);
    webrtcService.onParticipantDisconnected(handleParticipantDisconnected);
    webrtcService.onParticipantStateChanged(handleParticipantStateChanged);

    return () => {
      webrtcService.onParticipantConnected(() => {});
      webrtcService.onParticipantDisconnected(() => {});
      webrtcService.onParticipantStateChanged(() => {});
    };
  }, [currentUserIdStr, messages, chatParticipants, groupDetail]);

  // Sync streams to participants
  useEffect(() => {
    setParticipants((prev) => {
      if (prev.length === 0) return prev;

      const next = [...prev];

      const localIdx = next.findIndex((p) => p.id === currentUserIdStr);
      if (localIdx !== -1) {
        next[localIdx] = { ...next[localIdx], stream: localStream, isVideoOn: !!localStream };
      }

      next.forEach((p, idx) => {
        if (p.id !== currentUserIdStr) {
          const stream = remoteStreams.get(p.id);
          next[idx] = { ...p, stream: stream || null, isVideoOn: !!stream };
        }
      });

      return next;
    });
  }, [localStream, remoteStreams, currentUserIdStr]);

  const [currentTopic, setCurrentTopic] = useState<string>("");
  const [currentQuestion, setCurrentQuestion] = useState<string>("");

  const isHost = activeSession?.hostId === user?.id;

  // END 처리
  useEffect(() => {
    const endMessage = messages.find((msg: Message) => isSystemMessage(msg) && msg.type === "END");
    if (!endMessage) return;

    leaveRoom();
    chatDisconnect();

    setTimeout(() => {
      if (groupId) window.location.href = `/groups/${groupId}`;
      else navigateTo("lobby");
    }, 1000);
  }, [messages, leaveRoom, chatDisconnect, groupId, navigateTo]);

  // [STT] ✅ 그대로 유지
  useEffect(() => {
    if (!groupId || !user) return;

    const participantId = user.id.toString();
    const roomId = groupId;
    const ws = aiService.connectSTT(roomId, participantId);

    ws.onopen = () => console.log("[InterviewRoom] STT WebSocket Connected");
    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      console.log("[InterviewRoom] STT Message:", data);
    };
    ws.onerror = (err) => console.error("[InterviewRoom] STT WebSocket Error:", err);

    let mediaRecorder: MediaRecorder | null = null;
    let audioStream: MediaStream | null = null;

    const startStreaming = async () => {
      try {
        audioStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaRecorder = new MediaRecorder(audioStream, { mimeType: "audio/webm" });

        mediaRecorder.ondataavailable = (e) => {
          if (e.data.size > 0 && ws.readyState === WebSocket.OPEN) {
            ws.send(e.data);
          }
        };

        mediaRecorder.start(250);
      } catch (e) {
        console.error("Failed to start audio streaming", e);
      }
    };

    startStreaming();

    return () => {
      ws.close();
      if (mediaRecorder) mediaRecorder.stop();
      if (audioStream) audioStream.getTracks().forEach((t) => t.stop());
    };
  }, [groupId, user]);

  const handleToggleMic = () => {
    setIsMuted((prev) => {
      const next = !prev;
      rtcToggleAudio();
      setParticipants((ps) => ps.map((p) => (p.id === currentUserIdStr ? { ...p, isMuted: next } : p)));
      return next;
    });
  };

  const handleToggleVideo = () => {
    setIsVideoOn((prev) => {
      const next = !prev;
      rtcToggleVideo();
      setParticipants((ps) => ps.map((p) => (p.id === currentUserIdStr ? { ...p, isVideoOn: next } : p)));
      return next;
    });
  };

  const handleToggleRecording = () => setIsRecording(!isRecording);
  const handleToggleChat = () => setIsChatOpen(!isChatOpen);

  const handleLeave = async () => {
    if (!confirm("세션에서 나가시겠습니까?")) return;

    leaveRoom();
    chatDisconnect();

    if (groupId) window.location.href = `/groups/${groupId}`;
    else navigateTo("lobby");
  };

  const handleEndSession = () => setIsEndDialogOpen(true);

  const handleConfirmEnd = async () => {
    if (!groupId || !currentSessionId) {
      toast.error("세션 정보가 없습니다.");
      return;
    }
    if (!isHost) {
      toast.error("세션 호스트만 종료할 수 있습니다.");
      return;
    }

    try {
      await sessionService.endSession(Number(groupId), currentSessionId);
      toast.success("세션이 종료되었습니다.");
      setIsEndDialogOpen(false);
    } catch (error: any) {
      console.error("Failed to end session:", error);
      toast.error("세션 종료에 실패했습니다: " + (error.message || "알 수 없는 오류"));
      setIsEndDialogOpen(false);
    }
  };

  const handleGenerateTopic = async () => {
    if (!groupId) return;
    try {
      const { content } = await aiService.consumeTopic(Number(groupId));
      setCurrentTopic(content);
      toast.success("새로운 주제가 생성되었습니다.");
    } catch (error) {
      console.error("Failed to generate topic:", error);
      toast.error("사용 가능한 주제가 없습니다. 주제를 먼저 생성해주세요.");
    }
  };

  const handleGenerateQuestion = async () => {
    if (!groupId) return;
    try {
      const { content } = await aiService.consumeQuestion(Number(groupId));
      setCurrentQuestion(content);
      toast.success("새로운 질문이 생성되었습니다.");
    } catch (error) {
      console.error("Failed to generate question:", error);
      toast.error("사용 가능한 질문이 없습니다. 질문을 먼저 생성해주세요.");
    }
  };

  return (
      <div className="h-screen flex flex-col bg-gray-900 relative">
        {currentTopic && (
            <div
                className={cn(
                    "absolute top-4 left-4 z-20 transition-all duration-300",
                    isChatOpen ? "w-[calc((100%-20rem-2rem)/2)]" : "w-[calc(50%-2rem)]"
                )}
            >
              <div className="bg-red-500/30 backdrop-blur-lg text-white px-6 py-4 rounded-lg shadow-lg flex items-center justify-between">
                <div className="flex items-center gap-3 flex-1">
                  <Sparkles className="size-5 flex-shrink-0 drop-shadow-md" />
                  <div>
                    <p className="text-xs font-semibold mb-1 drop-shadow-md">면접 주제</p>
                    <p className="text-lg font-bold drop-shadow-md">{currentTopic}</p>
                  </div>
                </div>
                <Button variant="ghost" size="sm" className="text-white hover:bg-white/20" onClick={() => setCurrentTopic("")}>
                  <X className="size-4" />
                </Button>
              </div>
            </div>
        )}

        {currentQuestion && (
            <div
                className={cn(
                    "absolute top-4 z-20 transition-all duration-300",
                    isChatOpen ? "right-[21rem] w-[calc((100%-20rem-2rem)/2)]" : "right-4 w-[calc(50%-2rem)]"
                )}
            >
              <div className="bg-blue-500/30 backdrop-blur-lg text-white px-6 py-4 rounded-lg shadow-lg flex items-center justify-between">
                <div className="flex items-center gap-3 flex-1">
                  <HelpCircle className="size-5 flex-shrink-0 drop-shadow-md" />
                  <div>
                    <p className="text-xs font-semibold mb-1 drop-shadow-md">면접 질문</p>
                    <p className="text-lg font-bold drop-shadow-md">{currentQuestion}</p>
                  </div>
                </div>
                <Button variant="ghost" size="sm" className="text-white hover:bg-white/20" onClick={() => setCurrentQuestion("")}>
                  <X className="size-4" />
                </Button>
              </div>
            </div>
        )}

        {isChatOpen && (
            <div className="w-80 border-l border-gray-700 flex flex-col absolute right-0 top-0 bottom-20 z-30 bg-gray-800">
              <StompChat
                  sessionId={currentSessionId || (sessionIdFromUrl ? Number(sessionIdFromUrl) : 1)}
                  onClose={handleToggleChat}
              />
            </div>
        )}

        <div className="flex items-center justify-between px-4 py-3 bg-gray-800 border-b border-gray-700 relative z-10">
          <div className="flex items-center gap-4">
            <h1 className="text-lg font-bold text-white">{group?.title || "면접 스터디"}</h1>
            <Badge className="bg-red-600">
              <span className="size-2 bg-white rounded-full animate-pulse mr-2" />
              LIVE
            </Badge>
          </div>
        </div>

        <div className="flex-1 flex overflow-hidden relative">
          <div className={cn("flex-1 p-4 overflow-auto transition-all duration-300", isChatOpen && "mr-80")}>
            <div
                className={`grid h-full gap-4 ${
                    participants.length === 1
                        ? "grid-cols-1"
                        : participants.length === 2
                            ? "grid-cols-2"
                            : participants.length <= 4
                                ? "grid-cols-2 grid-rows-2"
                                : "grid-cols-3 grid-rows-2"
                }`}
            >
              {participants.map((participant) => (
                  <VideoParticipant
                      key={participant.id}
                      participant={participant}
                      onPin={() => {}}
                      isLocal={participant.id === currentUserIdStr}
                  />
              ))}
            </div>
          </div>
        </div>

        {isHost && (
            <div className="absolute bottom-24 left-1/2 -translate-x-1/2 z-10 flex gap-3">
              <Button onClick={handleGenerateTopic} className="gap-2 bg-red-600 hover:bg-red-700 shadow-lg">
                <Sparkles className="size-4" />
                주제 생성
              </Button>
              <Button onClick={handleGenerateQuestion} className="gap-2 bg-blue-600 hover:bg-blue-700 shadow-lg">
                <HelpCircle className="size-4" />
                질문 생성
              </Button>
            </div>
        )}

        <div className="flex items-center justify-center gap-4 p-4 bg-gray-900 border-t border-gray-800 relative z-40">
          <div className="flex items-center gap-3">
            <Button
                size="icon"
                variant={isMuted ? "destructive" : "secondary"}
                className={cn("size-12 rounded-full", !isMuted && "bg-gray-700 hover:bg-gray-600 text-white")}
                onClick={handleToggleMic}
            >
              {isMuted ? <MicOff className="size-5" /> : <Mic className="size-5" />}
            </Button>

            <Button
                size="icon"
                variant={!isVideoOn ? "destructive" : "secondary"}
                className={cn("size-12 rounded-full", isVideoOn && "bg-gray-700 hover:bg-gray-600 text-white")}
                onClick={handleToggleVideo}
            >
              {isVideoOn ? <Video className="size-5" /> : <VideoOff className="size-5" />}
            </Button>

            <Button
                size="icon"
                variant="secondary"
                className={cn(
                    "size-12 rounded-full",
                    isRecording ? "bg-red-600 hover:bg-red-700 text-white animate-pulse" : "bg-gray-700 hover:bg-gray-600 text-white"
                )}
                onClick={handleToggleRecording}
            >
              {isRecording ? <Square className="size-5 fill-current" /> : <Circle className="size-6 fill-red-600 text-red-600" />}
            </Button>

            {isHost ? (
                <Button size="icon" variant="destructive" className="size-12 rounded-full" onClick={handleEndSession}>
                  <PhoneOff className="size-5" />
                </Button>
            ) : (
                <Button size="icon" variant="destructive" className="size-12 rounded-full" onClick={handleLeave}>
                  <PhoneOff className="size-5" />
                </Button>
            )}
          </div>

          <div className="absolute right-4 bottom-4 flex gap-2">
            <Button
                size="icon"
                variant="secondary"
                className={cn(
                    "size-11 rounded-full",
                    isChatOpen ? "bg-blue-600 hover:bg-blue-700 text-white" : "bg-gray-700 hover:bg-gray-600 text-white"
                )}
                onClick={handleToggleChat}
            >
              <MessageSquare className="size-5" />
            </Button>

            <Button size="icon" variant="secondary" className="size-11 rounded-full bg-gray-700 hover:bg-gray-600 text-white">
              <Settings className="size-5" />
            </Button>
          </div>
        </div>

        <SessionEndDialog
            open={isEndDialogOpen}
            onOpenChange={setIsEndDialogOpen}
            onConfirm={handleConfirmEnd}
            sessionDuration="23분 45초"
            participantCount={participants.length}
            questionCount={6}
        />
      </div>
  );
}
