import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "@/app/contexts/AuthContext";
import { VideoParticipant, Participant } from "@/app/components/VideoParticipant";
import { StompChat } from "@/app/components/StompChat";
import { SessionEndDialog } from "@/app/components/SessionEndDialog";
import { Badge } from "@/app/components/ui/badge";
import { Button } from "@/app/components/ui/button";
import {
  Mic, MicOff, Video, VideoOff, Circle, Square, PhoneOff, MessageSquare, X, Sparkles, HelpCircle,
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
  const { messages, participants: chatParticipants, disconnect } = useChat();

  const { groupId } = useParams<{ groupId: string }>();
  const [searchParams] = useSearchParams();
  const sessionIdFromUrl = searchParams.get("sessionId");

  const {
    joinRoom,
    leaveRoom,
    localStream,
    remoteStreams,
    toggleAudio: rtcToggleAudio,
    toggleVideo: rtcToggleVideo,
  } = useWebRTC();

  // --- state ---
  const [participants, setParticipants] = useState<Participant[]>([]);
  const participantStreamsRef = useRef<Map<string, MediaStream | null>>(new Map());

  // ✅ stream 변경을 렌더에 반영하기 위한 tick
  const [streamTick, setStreamTick] = useState(0);

  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOn, setIsVideoOn] = useState(true);
  const [isRecording, setIsRecording] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isEndDialogOpen, setIsEndDialogOpen] = useState(false);
  const [activeSession, setActiveSession] = useState<ActiveSessionResponse | null>(null);

  const [currentTopic, setCurrentTopic] = useState<string>("");
  const [currentQuestion, setCurrentQuestion] = useState<string>("");

  const [resolvedSessionId, setResolvedSessionId] = useState<number | null>(null);

  const currentUserIdStr = useMemo(() => {
    if (!user?.id && user?.id !== 0) return "";
    return String(user.id);
  }, [user?.id]);

  const isHost = activeSession?.hostId === user?.id;
  const group = groupId ? getGroup(groupId) : undefined;

  // join/leave 안정화
  const joinRoomRef = useRef(joinRoom);
  const leaveRoomRef = useRef(leaveRoom);
  useEffect(() => {
    joinRoomRef.current = joinRoom;
    leaveRoomRef.current = leaveRoom;
  }, [joinRoom, leaveRoom]);

  const joinedSessionIdRef = useRef<number | null>(null);
  const didUnmountRef = useRef(false);

  // --- STT refs ---
  const sttWsRef = useRef<WebSocket | null>(null);
  const sttRecorderRef = useRef<MediaRecorder | null>(null);
  const sttAudioStreamRef = useRef<MediaStream | null>(null);

  const stopSttStreaming = useCallback(() => {
    try {
      if (sttRecorderRef.current && sttRecorderRef.current.state !== "inactive") {
        sttRecorderRef.current.stop();
      }
    } catch {}
    sttRecorderRef.current = null;

    if (sttAudioStreamRef.current) {
      sttAudioStreamRef.current.getTracks().forEach((t) => t.stop());
      sttAudioStreamRef.current = null;
    }

    if (sttWsRef.current) {
      try { sttWsRef.current.close(); } catch {}
      sttWsRef.current = null;
    }
  }, []);

  // 로그인 체크
  useEffect(() => {
    if (!isLoggedIn) {
      alert("로그인이 필요합니다.");
      navigateTo("home");
    }
  }, [isLoggedIn, navigateTo]);

  /**
   * 1) sessionId 확정
   */
  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      if (!groupId) return;

      try {
        const [detail, sessionData] = await Promise.all([
          groupService.getGroupDetail(groupId),
          sessionService.getActiveSession(Number(groupId)),
        ]);

        if (cancelled) return;

        if (user) {
          const userIdStr = String(user.id);
          setParticipants([
            {
              id: userIdStr,
              name: user.nickname || "나",
              role:
                  detail.members.find((m: any) => m.id === userIdStr)?.role === "leader"
                      ? "interviewer"
                      : "interviewee",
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
          setResolvedSessionId(sessionData.sessionId);
        } else if (sessionIdFromUrl) {
          setResolvedSessionId(Number(sessionIdFromUrl));
        } else {
          setResolvedSessionId(null);
        }
      } catch (e) {
        console.error("[InterviewRoomPage] Failed to load group/session:", e);
        if (!cancelled && sessionIdFromUrl) setResolvedSessionId(Number(sessionIdFromUrl));
      }
    };

    load();

    return () => { cancelled = true; };
  }, [groupId, sessionIdFromUrl, user]);

  /**
   * 2) join: resolvedSessionId 확정되면 딱 1번
   */
  useEffect(() => {
    if (!resolvedSessionId) return;
    if (!groupId) return;
    if (!currentUserIdStr) return;

    if (joinedSessionIdRef.current === resolvedSessionId) return;

    joinedSessionIdRef.current = resolvedSessionId;
    console.log("[InterviewRoomPage] joinRoom once with sessionId:", resolvedSessionId);

    joinRoomRef.current(String(resolvedSessionId));
  }, [resolvedSessionId, groupId, currentUserIdStr]);

  /**
   * 3) 언마운트 정리
   */
  useEffect(() => {
    return () => {
      didUnmountRef.current = true;
      stopSttStreaming();
      leaveRoomRef.current();
    };
  }, [stopSttStreaming]);

  /**
   * LiveKit participant events (webrtcService callbacks)
   */
  useEffect(() => {
    const participantNicknameMap = new Map<number, string>();
    chatParticipants.forEach((p) => participantNicknameMap.set(p.userId, p.nickname));

    const handleParticipantConnected = (participantIdentity: string, participantName: string) => {
      console.log("[InterviewRoomPage] Participant connected:", participantIdentity, participantName);
      if (participantIdentity === currentUserIdStr) return;

      const userId = Number(participantIdentity);
      const nickname =
          participantNicknameMap.get(userId) ||
          messages.find(
              (msg: Message) =>
                  isSystemMessage(msg) &&
                  msg.type === "ENTER" &&
                  (msg.userId === userId ||
                      msg.userId === Number(participantIdentity) ||
                      String(msg.userId) === participantIdentity)
          )?.nickname ||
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
      console.log("[InterviewRoomPage] Participant disconnected:", participantIdentity);
      setParticipants((prev) => prev.filter((p) => p.id !== participantIdentity));
      participantStreamsRef.current.delete(participantIdentity);
      setStreamTick((t) => t + 1);
    };

    const handleParticipantStateChanged = (participantIdentity: string, muted: boolean, videoOn: boolean) => {
      if (participantIdentity === currentUserIdStr) return;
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
  }, [currentUserIdStr, messages, chatParticipants]);

  /**
   * ✅ stream 매칭 + tick 트리거
   */
  useEffect(() => {
    let changed = false;

    // local
    if (currentUserIdStr) {
      const prev = participantStreamsRef.current.get(currentUserIdStr) ?? null;
      const next = localStream ?? null;
      if (prev !== next) {
        participantStreamsRef.current.set(currentUserIdStr, next);
        changed = true;
      }
    }

    // remote
    remoteStreams.forEach((stream, identity) => {
      const prev = participantStreamsRef.current.get(identity) ?? null;
      const next = stream ?? null;
      if (prev !== next) {
        participantStreamsRef.current.set(identity, next);
        changed = true;
      }
    });

    // remote에서 사라진 id null 처리
    const remoteIds = new Set(Array.from(remoteStreams.keys()));
    Array.from(participantStreamsRef.current.keys()).forEach((id) => {
      if (id === currentUserIdStr) return;
      if (!remoteIds.has(id)) {
        if (participantStreamsRef.current.get(id) !== null) {
          participantStreamsRef.current.set(id, null);
          changed = true;
        }
      }
    });

    if (changed) setStreamTick((t) => t + 1);
  }, [localStream, remoteStreams, currentUserIdStr]);

  /**
   * END 메시지 처리
   */
  useEffect(() => {
    const endMessage = messages.find((msg: Message) => isSystemMessage(msg) && msg.type === "END");
    if (!endMessage) return;

    console.log("[InterviewRoomPage] END message received, leaving session...");
    stopSttStreaming();
    leaveRoom();
    disconnect();

    setTimeout(() => {
      if (groupId) window.location.href = `/groups/${groupId}`;
      else navigateTo("lobby");
    }, 800);
  }, [messages, stopSttStreaming, leaveRoom, disconnect, groupId, navigateTo]);

  /**
   * STT 녹음 on/off
   */
  useEffect(() => {
    if (!groupId || !user) return;

    if (!isRecording) {
      stopSttStreaming();
      return;
    }

    if (sttWsRef.current || sttRecorderRef.current || sttAudioStreamRef.current) return;

    const participantId = String(user.id);
    const roomId = String(groupId);

    const ws = aiService.connectSTT(roomId, participantId);
    sttWsRef.current = ws;

    ws.onopen = async () => {
      try {
        const audioStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        sttAudioStreamRef.current = audioStream;

        let recorder: MediaRecorder;
        try {
          recorder = new MediaRecorder(audioStream, { mimeType: "audio/webm" });
        } catch {
          recorder = new MediaRecorder(audioStream);
        }

        sttRecorderRef.current = recorder;

        recorder.ondataavailable = (e) => {
          if (e.data.size > 0 && ws.readyState === WebSocket.OPEN) ws.send(e.data);
        };

        recorder.start(250);
      } catch (e) {
        toast.error("오디오 권한이 필요합니다.");
        stopSttStreaming();
        setIsRecording(false);
      }
    };

    ws.onclose = () => {
      if (!didUnmountRef.current && isRecording) setIsRecording(false);
      stopSttStreaming();
    };

    return () => {
      stopSttStreaming();
    };
  }, [isRecording, groupId, user, stopSttStreaming]);

  // --- UI handlers ---
  const handleToggleMic = () => {
    setIsMuted((prev) => {
      const newState = !prev;
      rtcToggleAudio();
      setParticipants((ps) =>
          ps.map((p) => (p.id === currentUserIdStr ? { ...p, isMuted: newState } : p))
      );
      return newState;
    });
  };

  const handleToggleVideo = () => {
    setIsVideoOn((prev) => {
      const newState = !prev;
      rtcToggleVideo();
      setParticipants((ps) =>
          ps.map((p) => (p.id === currentUserIdStr ? { ...p, isVideoOn: newState } : p))
      );
      return newState;
    });
  };

  const handleToggleRecording = () => setIsRecording((prev) => !prev);
  const handleToggleChat = () => setIsChatOpen((prev) => !prev);

  const handleLeave = async () => {
    if (!confirm("세션에서 나가시겠습니까?")) return;
    stopSttStreaming();
    setIsRecording(false);
    leaveRoom();
    if (groupId) window.location.href = `/groups/${groupId}`;
    else navigateTo("lobby");
  };

  const handleEndSession = () => setIsEndDialogOpen(true);

  const handleConfirmEnd = async () => {
    if (!groupId || !resolvedSessionId) {
      toast.error("세션 정보가 없습니다.");
      return;
    }
    if (!isHost) {
      toast.error("세션 호스트만 종료할 수 있습니다.");
      return;
    }

    try {
      await sessionService.endSession(Number(groupId), resolvedSessionId);
      toast.success("세션이 종료되었습니다.");
      setIsEndDialogOpen(false);
    } catch (error: any) {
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
    } catch {
      toast.error("사용 가능한 주제가 없습니다. 주제를 먼저 생성해주세요.");
    }
  };

  const handleGenerateQuestion = async () => {
    if (!groupId) return;
    try {
      const { content } = await aiService.consumeQuestion(Number(groupId));
      setCurrentQuestion(content);
      toast.success("새로운 질문이 생성되었습니다.");
    } catch {
      toast.error("사용 가능한 질문이 없습니다. 질문을 먼저 생성해주세요.");
    }
  };

  return (
      <div className="h-screen flex flex-col bg-gray-900 relative">
        {/* (UI는 네 코드 그대로 유지) */}

        {/* Right Sidebar - Chat */}
        {isChatOpen && (
            <div className="w-80 border-l border-gray-700 flex flex-col absolute right-0 top-0 bottom-20 z-30 bg-gray-800">
              <StompChat
                  sessionId={resolvedSessionId || (sessionIdFromUrl ? Number(sessionIdFromUrl) : 1)}
                  onClose={handleToggleChat}
              />
            </div>
        )}

        {/* Top Bar */}
        <div className="flex items-center justify-between px-4 py-3 bg-gray-800 border-b border-gray-700 relative z-10">
          <div className="flex items-center gap-4">
            <h1 className="text-lg font-bold text-white">{group?.title || "면접 스터디"}</h1>
            <Badge className="bg-red-600">
              <span className="size-2 bg-white rounded-full animate-pulse mr-2" />
              LIVE
            </Badge>
          </div>
        </div>

        {/* Main Content */}
        <div className="flex-1 flex overflow-hidden relative">
          <div
              data-tick={streamTick}
              className={cn("flex-1 p-4 overflow-auto transition-all duration-300", isChatOpen && "mr-80")}
          >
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
                      stream={participantStreamsRef.current.get(participant.id) ?? null}
                      isLocal={participant.id === currentUserIdStr}
                  />
              ))}
            </div>
          </div>
        </div>

        {/* Bottom Controls (네 UI 유지) */}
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
                    isRecording
                        ? "bg-red-600 hover:bg-red-700 text-white animate-pulse"
                        : "bg-gray-700 hover:bg-gray-600 text-white"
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
