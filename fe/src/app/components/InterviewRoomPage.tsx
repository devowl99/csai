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
  Mic,
  MicOff,
  Video,
  VideoOff,
  Circle,
  Square,
  PhoneOff,
  MessageSquare,
  X,
  Sparkles,
  HelpCircle,
  Loader2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useNavigation } from "@/app/contexts/NavigationContext";
import { useGroups } from "@/app/contexts/GroupContext";
import { useChat } from "@/app/contexts/ChatContext";
import { useWebRTC } from "@/app/contexts/WebRTCContext";
import { Message, isSystemMessage, SystemMessage } from "@/types/chat";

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
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOn, setIsVideoOn] = useState(true);
  const [isRecording, setIsRecording] = useState(false);
  const [isStopping, setIsStopping] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isEndDialogOpen, setIsEndDialogOpen] = useState(false);
  const [activeSession, setActiveSession] = useState<ActiveSessionResponse | null>(null);
  const [lastSeenMessageIndex, setLastSeenMessageIndex] = useState(-1);

  const recordingOrderRef = useRef(1);

  const [currentDisplay, setCurrentDisplay] = useState<{
    type: "topic" | "question" | null;
    content: string;
  }>({ type: null, content: "" });

  const [resolvedSessionId, setResolvedSessionId] = useState<number | null>(null);

  const currentUserIdStr = useMemo(() => {
    if (!user?.id && user?.id !== 0) return "";
    return String(user.id);
  }, [user?.id]);

  const isHost = activeSession?.hostId === user?.id;
  const group = groupId ? getGroup(groupId) : undefined;

  // --- refs ---
  const joinRoomRef = useRef(joinRoom);
  const leaveRoomRef = useRef(leaveRoom);
  useEffect(() => {
    joinRoomRef.current = joinRoom;
    leaveRoomRef.current = leaveRoom;
  }, [joinRoom, leaveRoom]);

  const joinedSessionIdRef = useRef<number | null>(null);
  const didUnmountRef = useRef(false);

  // --- ✅ 추가된 믹싱 레코더 Ref ---
  const mixedRecorderRef = useRef<any>(null);

  /**
   * ✅ 수정된 STT 정지 및 클린업 함수
   * - stop 시그널 전송 및 레코더 해제 로직 통합
   */
  const stopSttStreaming = useCallback(async () => {
    if (mixedRecorderRef.current) {
      // 1. 현재의 order 값을 가져옵니다.
      const currentOrder = recordingOrderRef.current;
      console.log(`[InterviewRoom] Stopping mixed recorder with order: ${currentOrder}`);
      
      try {
        // 2. 클래스 내부의 stop(order) 메서드를 호출합니다.
        await mixedRecorderRef.current.stop(currentOrder); 
      } catch (error) {
        console.error("[STT] Stop signaling failed:", error);
      } finally {
        mixedRecorderRef.current = null;
      }
    }
    setIsRecording(false);
    setIsStopping(false);
    
    // WebSocket으로 녹음 중지 완료 상태 전송
    if (resolvedSessionId) {
      webrtcService.sendRecordingStop(resolvedSessionId);
    }
  }, [resolvedSessionId]);

  // 로그인 체크
  useEffect(() => {
    if (!isLoggedIn) {
      alert("로그인이 필요합니다.");
      navigateTo("home");
    }
  }, [isLoggedIn, navigateTo]);

  // sessionId 확정 로직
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
              role: detail.members.find((m: any) => String(m.id) === userIdStr)?.role === "leader"
                ? "interviewer"
                : "interviewee",
              isMuted: false,
              isVideoOn: true,
              isSpeaking: false,
            },
          ]);
        }

        if (sessionData) {
          setActiveSession(sessionData);
          setResolvedSessionId(sessionData.sessionId);
        } else if (sessionIdFromUrl) {
          setResolvedSessionId(Number(sessionIdFromUrl));
        }
      } catch (e) {
        console.error("[InterviewRoomPage] Failed to load group/session:", e);
        if (!cancelled && sessionIdFromUrl) setResolvedSessionId(Number(sessionIdFromUrl));
      }
    };
    load();
    return () => { cancelled = true; };
  }, [groupId, sessionIdFromUrl, user]);

  // 세션 join
  useEffect(() => {
    if (!resolvedSessionId || !groupId || !currentUserIdStr) return;
    if (joinedSessionIdRef.current === resolvedSessionId) return;
    joinedSessionIdRef.current = resolvedSessionId;
    joinRoomRef.current(String(resolvedSessionId));
  }, [resolvedSessionId, groupId, currentUserIdStr]);

  // 언마운트 정리
  useEffect(() => {
    return () => {
      didUnmountRef.current = true;
      stopSttStreaming();
      leaveRoomRef.current();
    };
  }, [stopSttStreaming]);

  // LiveKit 참가자 이벤트 처리
  useEffect(() => {
    const participantNicknameMap = new Map<number, string>();
    chatParticipants.forEach((p) => participantNicknameMap.set(p.userId, p.nickname));

    const handleParticipantConnected = (participantIdentity: string, participantName: string) => {
      if (participantIdentity === currentUserIdStr) return;
      const userId = Number(participantIdentity);
      const nickname = participantNicknameMap.get(userId) ||
        messages.find((msg: Message) => isSystemMessage(msg) && msg.type === "ENTER" && String(msg.userId) === participantIdentity)?.nickname ||
        participantName || participantIdentity;

      setParticipants((prev) => {
        if (prev.find((p) => p.id === participantIdentity)) return prev;
        return [...prev, {
          id: participantIdentity,
          name: nickname,
          role: "interviewee",
          isMuted: false,
          isVideoOn: true,
          isSpeaking: false,
        }];
      });
    };

    const handleParticipantDisconnected = (identity: string) => {
      setParticipants((prev) => prev.filter((p) => p.id !== identity));
    };

    const handleParticipantStateChanged = (
      participantIdentity: string,
      muted: boolean,
      videoOn: boolean
    ) => {
      setParticipants((prev) =>
        prev.map((p) => (p.id === participantIdentity ? { ...p, isMuted: muted, isVideoOn: videoOn } : p))
      );
    };

    webrtcService.onParticipantConnected(handleParticipantConnected);
    webrtcService.onParticipantDisconnected(handleParticipantDisconnected);
    webrtcService.onParticipantStateChanged(handleParticipantStateChanged);

    return () => {
      webrtcService.onParticipantConnected(() => { });
      webrtcService.onParticipantDisconnected(() => { });
      webrtcService.onParticipantStateChanged(() => { });
    };
  }, [currentUserIdStr, messages, chatParticipants]);

  // ✅ chatParticipants 업데이트 시 기존 참여자들의 닉네임 동기화
  useEffect(() => {
    if (chatParticipants.length === 0) return;
    
    const nicknameMap = new Map<number, string>();
    chatParticipants.forEach((p) => nicknameMap.set(p.userId, p.nickname));

    setParticipants((prev) =>
      prev.map((p) => {
        const userId = Number(p.id);
        const updatedNickname = nicknameMap.get(userId);
        // 닉네임이 업데이트되었고, 현재 이름이 "사용자 X" 형식이거나 다른 닉네임과 다르면 업데이트
        if (updatedNickname && updatedNickname !== p.name) {
          return { ...p, name: updatedNickname };
        }
        return p;
      })
    );
  }, [chatParticipants]);

  // stream 매칭
  useEffect(() => {
    if (participants.length === 0) return;
    setParticipants((prev) => {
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
  }, [localStream, remoteStreams, currentUserIdStr, participants.length]);

  // END 메시지 수신 시 세션 종료 처리
  useEffect(() => {
    const endMessage = messages.find((msg: Message) => isSystemMessage(msg) && msg.type === "END");
    if (!endMessage) return;
    stopSttStreaming();
    leaveRoom();
    disconnect();
    setTimeout(() => {
      if (groupId) window.location.href = `/groups/${groupId}`;
      else navigateTo("lobby");
    }, 800);
  }, [messages, stopSttStreaming, leaveRoom, disconnect, groupId, navigateTo]);

  // 주제/질문 업데이트 메시지 처리
  useEffect(() => {
    const topicUpdate = messages
      .filter((msg: Message) => isSystemMessage(msg) && msg.type === "TOPIC_UPDATE" && msg.content)
      .slice(-1)[0] as SystemMessage | undefined;

    const questionUpdate = messages
      .filter((msg: Message) => isSystemMessage(msg) && msg.type === "QUESTION_UPDATE" && msg.content)
      .slice(-1)[0] as SystemMessage | undefined;

    if (topicUpdate && questionUpdate) {
      const topicTime = new Date(topicUpdate.timestamp).getTime();
      const questionTime = new Date(questionUpdate.timestamp).getTime();

      if (topicTime > questionTime) {
        setCurrentDisplay({ type: "topic", content: topicUpdate.content! });
      } else {
        setCurrentDisplay({ type: "question", content: questionUpdate.content! });
      }
    } else if (topicUpdate) {
      setCurrentDisplay({ type: "topic", content: topicUpdate.content! });
    } else if (questionUpdate) {
      setCurrentDisplay({ type: "question", content: questionUpdate.content! });
    }
  }, [messages]);

  // 녹음 상태 메시지 처리 (참여자 간 동기화)
  useEffect(() => {
    if (!activeSession?.hostId) return;

    // 호스트는 로컬 상태로 관리하므로 메시지 동기화 불필요
    if (user?.id === activeSession.hostId) return;

    // 비호스트만 메시지로 동기화
    const recordingMessages = messages.filter((msg: Message) => 
      isSystemMessage(msg) && 
      (msg.type === "RECORDING_START" || msg.type === "RECORDING_STOP" || msg.type === "RECORDING_STOPPING") &&
      msg.userId === activeSession.hostId // 호스트가 보낸 메시지만 처리
    ) as SystemMessage[];

    if (recordingMessages.length === 0) return;

    // 가장 최근 메시지
    const latestMessage = recordingMessages[recordingMessages.length - 1];

    // 비호스트는 호스트의 메시지로 상태 동기화
    if (latestMessage.type === "RECORDING_START") {
      setIsRecording(true);
      setIsStopping(false);
    } else if (latestMessage.type === "RECORDING_STOPPING") {
      setIsStopping(true);
      // isRecording은 그대로 유지 (아직 중지 중이므로)
    } else if (latestMessage.type === "RECORDING_STOP") {
      setIsRecording(false);
      setIsStopping(false);
    }
  }, [messages, activeSession?.hostId, user?.id]);

  useEffect(() => {
    if (isChatOpen) setLastSeenMessageIndex(messages.length - 1);
  }, [isChatOpen, messages.length]);

  /**
   * ✅ 추가된 기능: LiveKit 오디오 트랙 믹서 실시간 연동
   * - 녹음 중 새로운 참여자가 들어오면 즉시 믹서에 오디오 트랙을 추가합니다.
   */
  useEffect(() => {
    if (!isHost || !isRecording) return;

    // 1. LiveKit 서비스로부터 오디오 스트림 감지 시 믹서에 전달
    webrtcService.onAudioStream((identity, stream) => {
      if (mixedRecorderRef.current) {
        mixedRecorderRef.current.addTrack(identity, stream);
      }
    });

    // 2. 현재 방에 있는 기존 원격 참여자들의 스트림도 즉시 믹서에 추가
    remoteStreams.forEach((stream, identity) => {
      if (mixedRecorderRef.current) {
        mixedRecorderRef.current.addTrack(identity, stream);
      }
    });
  }, [isHost, isRecording, remoteStreams]);

  /**
   * ✅ 수정된 기능: 호스트 전용 오디오 믹싱 STT 로직
   * - 팀장만 모든 참여자의 소리를 믹싱하여 하나의 WS로 보냅니다.
   */
  useEffect(() => {
    if (!groupId || !user || !isHost || !resolvedSessionId) return;

    if (!isRecording) {
      stopSttStreaming(); // 녹음 해제 및 {type: "stop"} 신호 전송
      return;
    }

    if (mixedRecorderRef.current) return; // 이미 시작됨 중복 방지

    const startMixedStreaming = async () => {
      try {
        console.log("[InterviewRoom] Initiating mixed recording as host...");

        // 1. 믹싱 레코더 인스턴스 생성
        const recorder = aiService.createMixedRecorder(String(groupId), String(resolvedSessionId));
        mixedRecorderRef.current = recorder;

        // 2. 현재 상태값 기반으로 시작 (order 1 고정, 질문 내용 포함)
        const question = currentDisplay.content || "자유 대화";

        const order = recordingOrderRef.current;
        console.log(`[STT] 전송 시작 - Order: ${order}, Question: ${question}`);

        await recorder.start({ order, question });

        if (localStream) {
          console.log("[Mixer] Adding local stream (Host)");
          recorder.addTrack(String(user.id), localStream);
        }

        // 3. 현재 이미 존재하는 모든 원격 참여자의 오디오 트랙을 믹서에 연결
        remoteStreams.forEach((stream, identity) => {
          recorder.addTrack(identity, stream);
        });

      } catch (e) {
        console.error("[STT] Mixed recording start failed:", e);
        toast.error("녹음 및 믹싱 시작에 실패했습니다.");
        setIsRecording(false);
      }
    };

    startMixedStreaming();

    return () => {
      if (didUnmountRef.current) stopSttStreaming();
    };
  }, [isRecording, isHost, groupId, user, stopSttStreaming, remoteStreams, resolvedSessionId]);

  // --- UI handlers ---
  const handleToggleMic = () => {
    setIsMuted((prev) => {
      const newState = !prev;
      rtcToggleAudio();
      setParticipants((ps) => ps.map((p) => (p.id === currentUserIdStr ? { ...p, isMuted: newState } : p)));
      return newState;
    });
  };

  const handleToggleVideo = () => {
    setIsVideoOn((prev) => {
      const newState = !prev;
      rtcToggleVideo();
      setParticipants((ps) => ps.map((p) => (p.id === currentUserIdStr ? { ...p, isVideoOn: newState } : p)));
      return newState;
    });
  };

  /**
   * ✅ 수정된 기능: 녹음 버튼 권한 체크
   */
  const handleToggleRecording = () => {
    if (!isHost) {
      return;
    }

    if (!resolvedSessionId) {
      console.warn("[InterviewRoom] sessionId가 없어 녹음 상태를 전송할 수 없습니다.");
      return;
    }

    if (isRecording) {
      // 녹음 중지 시: stopSttStreaming 내부에서 stop(order)를 호출함
      setIsStopping(true);
      // WebSocket으로 녹음 중지 중 상태 전송
      webrtcService.sendRecordingStopping(resolvedSessionId);
      stopSttStreaming();
      
      // 다음 녹음 세션을 위해 번호 증가
      recordingOrderRef.current += 1;
      console.log(`[STT] 세션 종료. 다음 세션 Order: ${recordingOrderRef.current}`);
    } else {
      // 녹음 시작 시: useEffect가 isRecording 변화를 감지하여 start()를 실행함
      setIsRecording(true);
      // WebSocket으로 녹음 시작 상태 전송
      webrtcService.sendRecordingStart(resolvedSessionId);
    }
  };

  const handleToggleChat = () => {
    setIsChatOpen((prev) => {
      const newState = !prev;
      if (newState) setLastSeenMessageIndex(messages.length - 1);
      return newState;
    });
  };

  const hasNewMessages = useMemo(() => {
    if (isChatOpen) return false;
    return messages.length > lastSeenMessageIndex + 1;
  }, [isChatOpen, messages.length, lastSeenMessageIndex]);

  /**
   * ✅ 세션 진행 시간 계산
   * activeSession.startTime을 기준으로 현재까지의 경과 시간 계산
   * 함수로 구현하여 호출할 때마다 최신 시간으로 계산
   * 
   * 🔧 타임존 이슈 수정:
   * - 백엔드에서 LocalDateTime을 문자열로 보낼 때 타임존 정보가 없음 (예: "2026-02-06T01:00:00")
   * - new Date("2026-02-06T01:00:00")로 파싱하면 UTC로 해석되어 9시간 차이 발생
   * - 해결: 로컬 타임존으로 파싱해야 함
   * 
   * 방법 1 (현재): 타임존 suffix 추가
   * 방법 2 (더 범용적): 문자열을 파싱해서 로컬 Date 객체 생성
   */
  const calculateSessionDuration = (): string => {
    if (!activeSession?.startTime) return "0초";

    const startTimeStr = activeSession.startTime;
    // 백엔드 날짜가 UTC일 경우 한국 시간(+9) 보정을 위해 'Z'를 추가합니다.
    const normalizedDate = (startTimeStr && !startTimeStr.endsWith('Z')) ? `${startTimeStr}Z` : startTimeStr;
    const start = new Date(normalizedDate);
    const now = new Date();

    const diffMs = now.getTime() - start.getTime();
    const diffSecs = Math.max(0, Math.floor(diffMs / 1000));

    const hours = Math.floor(diffSecs / 3600);
    const minutes = Math.floor((diffSecs % 3600) / 60);
    const seconds = diffSecs % 60;

    if (hours > 0) return `${hours}시간 ${minutes}분`;
    if (minutes > 0) return `${minutes}분 ${seconds}초`;
    return `${seconds}초`;
  };

  const handleLeave = async () => {
    if (!confirm("세션에서 나가시겠습니까?")) return;
    await stopSttStreaming();
    leaveRoom();
    if (groupId) window.location.href = `/groups/${groupId}`;
    else navigateTo("lobby");
  };

  const handleEndSession = () => setIsEndDialogOpen(true);

  const handleConfirmEnd = async () => {
    if (!groupId || !resolvedSessionId) {
      return;
    }
    if (!isHost) {
      return;
    }
    try {
      await sessionService.endSession(Number(groupId), resolvedSessionId);
      toast.success("세션이 종료되었습니다.");
      setIsEndDialogOpen(false);
    } catch (error: any) {
      console.error("Failed to end session:", error);
      toast.error("세션 종료 실패");
      setIsEndDialogOpen(false);
    }
  };

  const handleGenerateTopic = async () => {
    if (!groupId) return;
    try {
      const { content } = await aiService.consumeTopic(Number(groupId));
      setCurrentDisplay({ type: "topic", content });
    } catch (error) {
      toast.error("사용 가능한 주제가 없습니다.");
    }
  };

  const handleGenerateQuestion = async () => {
    if (!groupId) return;
    try {
      const { content } = await aiService.consumeQuestion(Number(groupId));
      setCurrentDisplay({ type: "question", content });
    } catch (error) {
      toast.error("사용 가능한 질문이 없습니다.");
    }
  };

  return (
    <div className="h-screen flex flex-col bg-gray-900 relative">
      {/* 주제/질문 반투명 창 (마지막에 누른 것만 전체 화면 표시) */}
      {currentDisplay.type && currentDisplay.content && (
        <div
          className={cn(
            "absolute top-4 left-4 right-4 z-20 transition-all duration-300",
            isChatOpen && "right-[21rem]"
          )}
        >
          <div
            className={cn(
              "backdrop-blur-lg text-white px-6 py-4 rounded-lg shadow-lg flex items-center justify-between",
              currentDisplay.type === "topic" ? "bg-red-500/30" : "bg-blue-500/30"
            )}
          >
            <div className="flex items-center gap-3 flex-1">
              {currentDisplay.type === "topic" ? (
                <Sparkles className="size-5 flex-shrink-0 drop-shadow-md" />
              ) : (
                <HelpCircle className="size-5 flex-shrink-0 drop-shadow-md" />
              )}
              <div>
                <p className="text-xs font-semibold mb-1 drop-shadow-md">
                  {currentDisplay.type === "topic" ? "스터디 주제" : "면접 질문"}
                </p>
                <p className="text-lg font-bold drop-shadow-md">{currentDisplay.content}</p>
              </div>
            </div>
            <Button
              variant="ghost"
              size="sm"
              className="text-white hover:bg-white/20"
              onClick={() => setCurrentDisplay({ type: null, content: "" })}
            >
              <X className="size-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Right Sidebar - Chat */}
      {isChatOpen && (
        <div className="w-80 border-l border-gray-700 flex flex-col absolute right-0 top-0 bottom-20 z-30 bg-gray-800">
          <StompChat sessionId={resolvedSessionId || (sessionIdFromUrl ? Number(sessionIdFromUrl) : 1)} onClose={handleToggleChat} />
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
        {/* Center - Video Grid */}
        <div className={cn("flex-1 p-4 overflow-auto transition-all duration-300", isChatOpen && "mr-80")}>
          <div
            className={`grid h-full gap-4 ${participants.length === 1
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
                isLocal={participant.id === currentUserIdStr}
              />
            ))}
          </div>
        </div>
      </div>

      {/* 주제/질문 생성 버튼 (방장만 표시) */}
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

      {/* Bottom Controls */}
      <div className="flex items-center justify-center gap-4 p-4 bg-gray-900 border-t border-gray-800 relative z-40">
        <div className="flex items-center gap-3">
          {/* 음소거 */}
          <Button
            size="icon"
            variant={isMuted ? "destructive" : "secondary"}
            className={cn("size-12 rounded-full", !isMuted && "bg-gray-700 hover:bg-gray-600 text-white")}
            onClick={handleToggleMic}
          >
            {isMuted ? <MicOff className="size-5" /> : <Mic className="size-5" />}
          </Button>

          {/* 비디오 끄기 */}
          <Button
            size="icon"
            variant={!isVideoOn ? "destructive" : "secondary"}
            className={cn("size-12 rounded-full", isVideoOn && "bg-gray-700 hover:bg-gray-600 text-white")}
            onClick={handleToggleVideo}
          >
            {isVideoOn ? <Video className="size-5" /> : <VideoOff className="size-5" />}
          </Button>

          {/* 녹음/정지 (STT 송신 on/off) */}
          <Button
            size="icon"
            variant="secondary"
            disabled={!isHost || isStopping}
            className={cn(
              "size-12 rounded-full",
              isStopping
                ? "bg-gray-700 hover:bg-gray-600 text-white"
                : isRecording
                ? "bg-red-600 hover:bg-red-700 text-white animate-pulse"
                : "bg-gray-700 hover:bg-gray-600 text-white",
              !isHost && "opacity-50 cursor-not-allowed"
            )}
            onClick={handleToggleRecording}
          >
            {isStopping ? (
              <Loader2 className="size-5 animate-spin" />
            ) : isRecording ? (
              <Square className="size-5 fill-current" />
            ) : (
              <Circle className="size-6 fill-red-600 text-red-600" />
            )}
          </Button>

          {/* 호스트: 세션 종료 / 참여자: 세션 나가기 */}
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

        {/* 오른쪽 하단 - 채팅, 설정 */}
        <div className="absolute right-4 bottom-4 flex gap-2">
          <Button
            size="icon"
            variant="secondary"
            className={cn(
              "size-11 rounded-full relative",
              isChatOpen ? "bg-blue-600 hover:bg-blue-700 text-white" : "bg-gray-700 hover:bg-gray-600 text-white",
              hasNewMessages && !isChatOpen && "bg-blue-600 hover:bg-blue-700"
            )}
            onClick={handleToggleChat}
          >
            <MessageSquare className="size-5" />
            {hasNewMessages && (
              <span className="absolute -top-1 -right-1 size-3 bg-red-500 rounded-full border-2 border-gray-900 animate-pulse" />
            )}
          </Button>
        </div>
      </div>

      <SessionEndDialog
        open={isEndDialogOpen}
        onOpenChange={setIsEndDialogOpen}
        onConfirm={handleConfirmEnd}
        sessionDuration={calculateSessionDuration()}
        participantCount={participants.length}
      />
    </div>
  );
}