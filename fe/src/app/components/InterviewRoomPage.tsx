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
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isEndDialogOpen, setIsEndDialogOpen] = useState(false);
  const [activeSession, setActiveSession] = useState<ActiveSessionResponse | null>(null);
  const [lastSeenMessageIndex, setLastSeenMessageIndex] = useState(-1); // 마지막으로 본 메시지 인덱스

  // 주제/질문 상태 (마지막에 누른 것만 표시)
  const [currentDisplay, setCurrentDisplay] = useState<{
    type: "topic" | "question" | null;
    content: string;
  }>({ type: null, content: "" });

  // session id 확정 상태
  const [resolvedSessionId, setResolvedSessionId] = useState<number | null>(null);

  const currentUserIdStr = useMemo(() => {
    if (!user?.id && user?.id !== 0) return "";
    return String(user.id);
  }, [user?.id]);

  const isHost = activeSession?.hostId === user?.id;
  const group = groupId ? getGroup(groupId) : undefined;

  // --- refs (연결 관리) ---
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
      try {
        if (sttWsRef.current.readyState !== WebSocket.CLOSED && sttWsRef.current.readyState !== WebSocket.CLOSING) {
          sttWsRef.current.close();
        }
      } catch {}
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

<<<<<<< HEAD
    const handleParticipantStateChanged = (identity: string, muted: boolean, videoOn: boolean) => {
      if (identity === currentUserIdStr) return;
      setParticipants((prev) => prev.map((p) => (p.id === identity ? { ...p, isMuted: muted, isVideoOn: videoOn } : p)));
=======
    const handleParticipantStateChanged = (
        participantIdentity: string,
        muted: boolean,
        videoOn: boolean
    ) => {
      setParticipants((prev) =>
          prev.map((p) => (p.id === participantIdentity ? { ...p, isMuted: muted, isVideoOn: videoOn } : p))
      );
>>>>>>> develop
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

<<<<<<< HEAD
  // stream 매칭
=======
  /**
   * ✅ stream 매칭: identity 기반
   */
>>>>>>> develop
  useEffect(() => {
    if (participants.length === 0) return;
    setParticipants((prev) => {
<<<<<<< HEAD
      let hasChanges = false;
      const next = prev.map((p) => {
        const nextStream = p.id === currentUserIdStr ? localStream : (remoteStreams.get(p.id) ?? null);
        if (p.stream !== nextStream) {
          hasChanges = true;
          return { ...p, stream: nextStream };
=======
      const next = [...prev];

      // local
      const localIdx = next.findIndex((p) => p.id === currentUserIdStr);
      if (localIdx !== -1) {
        next[localIdx] = {
          ...next[localIdx],
          stream: localStream,
          isVideoOn: !!localStream,
        };
      }

      // remote
      next.forEach((p, idx) => {
        if (p.id !== currentUserIdStr) {
          const stream = remoteStreams.get(p.id);
          next[idx] = {
            ...p,
            stream: stream || null,
            isVideoOn: !!stream,
          };
>>>>>>> develop
        }
      });
<<<<<<< HEAD
      return hasChanges ? next : prev;
=======

      return next;
>>>>>>> develop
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

  /**
<<<<<<< HEAD
   * ✅ STT: 녹음 및 실시간 음성 전송 로직 (수정본)
=======
   * ✅ 주제/질문 업데이트 메시지 처리: STOMP로 받은 메시지로 currentDisplay 업데이트
   */
  useEffect(() => {
    // 가장 최근의 TOPIC_UPDATE 또는 QUESTION_UPDATE 메시지 찾기
    const topicUpdate = messages
      .filter((msg: Message) => isSystemMessage(msg) && msg.type === "TOPIC_UPDATE" && msg.content)
      .slice(-1)[0] as SystemMessage | undefined;
    
    const questionUpdate = messages
      .filter((msg: Message) => isSystemMessage(msg) && msg.type === "QUESTION_UPDATE" && msg.content)
      .slice(-1)[0] as SystemMessage | undefined;

    // 가장 최근 메시지가 무엇인지 확인 (timestamp 비교)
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

  /**
   * ✅ 채팅창이 열려있을 때는 항상 최신 메시지를 보고 있다고 가정
   */
  useEffect(() => {
    if (isChatOpen) {
      setLastSeenMessageIndex(messages.length - 1);
    }
  }, [isChatOpen, messages.length]);

  /**
   * ✅ STT: 녹음 버튼(isRecording)으로 연결/전송 제어
   * - on: WS connect + getUserMedia(audio) + MediaRecorder chunk 전송
   * - off: recorder stop + stream track stop + ws close
>>>>>>> develop
   */
  useEffect(() => {
    if (!groupId || !user) return;

    // 1. 녹음 중지 시그널 및 정리
    if (!isRecording) {
      if (sttWsRef.current && sttWsRef.current.readyState === WebSocket.OPEN) {
        sttWsRef.current.send(JSON.stringify({ type: "stop" }));
        console.log("[STT] Sent {type:stop} signal");
      }
      stopSttStreaming();
      return;
    }

    // 2. 중복 연결 방지
    if (sttWsRef.current || sttRecorderRef.current || sttAudioStreamRef.current) {
      return;
    }

    const participantId = String(user.id);
    const roomId = String(groupId);

    // 내부 함수로 비동기 실행 (마이크 권한 -> 웹소켓 연결 순서로 안정성 확보)
    const startStreaming = async () => {
      try {
        // ✅ [수정] 마이크 권한을 먼저 요청하여 브라우저 보안 차단 방지
        const audioStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        sttAudioStreamRef.current = audioStream;

        // 웹소켓 연결
        const ws = aiService.connectSTT(roomId, participantId);
        sttWsRef.current = ws;
        ws.binaryType = "arraybuffer";

        ws.onopen = () => {
          console.log("[InterviewRoom] STT WebSocket Connected");

          // ✅ 1. START 시그널 전송 (FastAPI 기록 시작 조건)
          ws.send(JSON.stringify({
            type: "start",
            order: 1,
            question: "" 
          }));

          // ✅ 2. 레코더 설정 및 시작 (목업 방식)
          let mimeType = "audio/webm;codecs=opus";
          if (!MediaRecorder.isTypeSupported(mimeType)) mimeType = "audio/webm";

          const recorder = new MediaRecorder(audioStream, { mimeType });
          sttRecorderRef.current = recorder;

          recorder.ondataavailable = async (e) => {
            if (e.data.size > 0 && ws.readyState === WebSocket.OPEN) {
              const buffer = await e.data.arrayBuffer();
              ws.send(buffer);
            }
          };

          recorder.onerror = (err) => console.error("[STT] Recorder error:", err);
          
          // 500ms 단위 청크 전송
          recorder.start(500); 
          console.log(`[STT] Recording start (${mimeType})`);
        };

        ws.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            if (data.type === "stopped") console.log("[STT] Server signal: stopped");
          } catch {}
        };

        ws.onerror = (err) => console.error("[STT] WebSocket Error:", err);

        ws.onclose = (ev: CloseEvent) => {
          console.log(`[STT] WS Closed (code=${ev.code})`);
          if (!didUnmountRef.current && isRecording) setIsRecording(false);
          stopSttStreaming();
        };

      } catch (e) {
        console.error("[STT] Failed to start STT:", e);
        toast.error("마이크 권한이 필요합니다.");
        setIsRecording(false);
        stopSttStreaming();
      }
    };

    startStreaming();

    return () => {
      // 의존성 변경 시 클린업
    };
  }, [isRecording, groupId, user, stopSttStreaming]);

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

<<<<<<< HEAD
  const handleToggleRecording = () => setIsRecording((prev) => !prev);
  const handleToggleChat = () => setIsChatOpen((prev) => !prev);
=======
  const handleToggleRecording = () => {
    setIsRecording((prev) => !prev);
  };

  const handleToggleChat = () => {
    setIsChatOpen((prev) => {
      const newState = !prev;
      // 채팅창이 열릴 때 마지막으로 본 메시지 인덱스 업데이트
      if (newState) {
        setLastSeenMessageIndex(messages.length - 1);
      }
      return newState;
    });
  };

  // 새 메시지 알림: 채팅창이 닫혀있을 때 새 메시지가 오면 알림 표시
  const hasNewMessages = useMemo(() => {
    if (isChatOpen) return false; // 채팅창이 열려있으면 알림 없음
    return messages.length > lastSeenMessageIndex + 1;
  }, [isChatOpen, messages.length, lastSeenMessageIndex]);
>>>>>>> develop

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
      console.error("Failed to end session:", error);
      toast.error("세션 종료 실패");
      setIsEndDialogOpen(false);
    }
  };

  const handleGenerateTopic = async () => {
    if (!groupId) return;
    try {
      const { content } = await aiService.consumeTopic(Number(groupId));
<<<<<<< HEAD
      setCurrentTopic(content);
      toast.success("새로운 주제 생성");
=======
      setCurrentDisplay({ type: "topic", content });
      toast.success("새로운 주제가 생성되었습니다.");
>>>>>>> develop
    } catch (error) {
      toast.error("사용 가능한 주제가 없습니다.");
    }
  };

  const handleGenerateQuestion = async () => {
    if (!groupId) return;
    try {
      const { content } = await aiService.consumeQuestion(Number(groupId));
<<<<<<< HEAD
      setCurrentQuestion(content);
      toast.success("새로운 질문 생성");
=======
      setCurrentDisplay({ type: "question", content });
      toast.success("새로운 질문이 생성되었습니다.");
>>>>>>> develop
    } catch (error) {
      toast.error("사용 가능한 질문이 없습니다.");
    }
  };

  return (
<<<<<<< HEAD
    <div className="h-screen flex flex-col bg-gray-900 relative">
      {/* 주제/질문 반투명 창 */}
      {currentTopic && (
        <div className={cn("absolute top-4 left-4 z-20 transition-all duration-300", isChatOpen ? "w-[calc((100%-20rem-2rem)/2)]" : "w-[calc(50%-2rem)]")}>
          <div className="bg-red-500/30 backdrop-blur-lg text-white px-6 py-4 rounded-lg shadow-lg flex items-center justify-between">
            <div className="flex items-center gap-3 flex-1">
              <Sparkles className="size-5 flex-shrink-0" />
              <div>
                <p className="text-xs font-semibold mb-1">면접 주제</p>
                <p className="text-lg font-bold">{currentTopic}</p>
              </div>
            </div>
            <Button variant="ghost" size="sm" className="text-white hover:bg-white/20" onClick={() => setCurrentTopic("")}><X className="size-4" /></Button>
          </div>
        </div>
      )}

      {currentQuestion && (
        <div className={cn("absolute top-4 z-20 transition-all duration-300", isChatOpen ? "right-[21rem] w-[calc((100%-20rem-2rem)/2)]" : "right-4 w-[calc(50%-2rem)]")}>
          <div className="bg-blue-500/30 backdrop-blur-lg text-white px-6 py-4 rounded-lg shadow-lg flex items-center justify-between">
            <div className="flex items-center gap-3 flex-1">
              <HelpCircle className="size-5 flex-shrink-0" />
              <div>
                <p className="text-xs font-semibold mb-1">면접 질문</p>
                <p className="text-lg font-bold">{currentQuestion}</p>
=======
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
>>>>>>> develop
              </div>
            </div>
            <Button variant="ghost" size="sm" className="text-white hover:bg-white/20" onClick={() => setCurrentQuestion("")}><X className="size-4" /></Button>
          </div>
        </div>
      )}

      {/* 우측 채팅 사이드바 */}
      {isChatOpen && (
        <div className="w-80 border-l border-gray-700 flex flex-col absolute right-0 top-0 bottom-20 z-30 bg-gray-800">
          <StompChat sessionId={resolvedSessionId || 1} onClose={handleToggleChat} />
        </div>
      )}

<<<<<<< HEAD
      {/* 상단 툴바 */}
      <div className="flex items-center justify-between px-4 py-3 bg-gray-800 border-b border-gray-700 relative z-10">
        <div className="flex items-center gap-4">
          <h1 className="text-lg font-bold text-white">{group?.title || "면접 스터디"}</h1>
          <Badge className="bg-red-600"><span className="size-2 bg-white rounded-full animate-pulse mr-2" />LIVE</Badge>
=======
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
>>>>>>> develop
        </div>
      </div>

      {/* 중앙 비디오 그리드 */}
      <div className="flex-1 flex overflow-hidden relative">
        <div className={cn("flex-1 p-4 overflow-auto transition-all duration-300", isChatOpen && "mr-80")}>
          <div className={`grid h-full gap-4 ${participants.length === 1 ? "grid-cols-1" : participants.length === 2 ? "grid-cols-2" : participants.length <= 4 ? "grid-cols-2 grid-rows-2" : "grid-cols-3 grid-rows-2"}`}>
            {participants.map((p) => (
              <VideoParticipant key={p.id} participant={p} isLocal={p.id === currentUserIdStr} />
            ))}
          </div>
        </div>
      </div>

      {/* 주제/질문 생성 버튼 (방장 전용) */}
      {isHost && (
        <div className="absolute bottom-24 left-1/2 -translate-x-1/2 z-10 flex gap-3">
          <Button onClick={handleGenerateTopic} className="gap-2 bg-red-600 hover:bg-red-700 shadow-lg"><Sparkles className="size-4" />주제 생성</Button>
          <Button onClick={handleGenerateQuestion} className="gap-2 bg-blue-600 hover:bg-blue-700 shadow-lg"><HelpCircle className="size-4" />질문 생성</Button>
        </div>
      )}

      {/* 하단 컨트롤러 */}
      <div className="flex items-center justify-center gap-4 p-4 bg-gray-900 border-t border-gray-800 relative z-40">
        <div className="flex items-center gap-3">
          <Button size="icon" variant={isMuted ? "destructive" : "secondary"} className={cn("size-12 rounded-full", !isMuted && "bg-gray-700 text-white")} onClick={handleToggleMic}>
            {isMuted ? <MicOff className="size-5" /> : <Mic className="size-5" />}
          </Button>

          <Button size="icon" variant={!isVideoOn ? "destructive" : "secondary"} className={cn("size-12 rounded-full", isVideoOn && "bg-gray-700 text-white")} onClick={handleToggleVideo}>
            {isVideoOn ? <Video className="size-5" /> : <VideoOff className="size-5" />}
          </Button>

          <Button size="icon" variant="secondary" className={cn("size-12 rounded-full", isRecording ? "bg-red-600 text-white animate-pulse" : "bg-gray-700 text-white")} onClick={handleToggleRecording}>
            {isRecording ? <Square className="size-5 fill-current" /> : <Circle className="size-6 fill-red-600 text-red-600" />}
          </Button>

          <Button size="icon" variant="destructive" className="size-12 rounded-full" onClick={isHost ? handleEndSession : handleLeave}>
            <PhoneOff className="size-5" />
          </Button>
        </div>

        <div className="absolute right-4 bottom-4">
          <Button size="icon" variant="secondary" className={cn("size-11 rounded-full", isChatOpen ? "bg-blue-600 text-white" : "bg-gray-700 text-white")} onClick={handleToggleChat}>
            <MessageSquare className="size-5" />
          </Button>
        </div>
      </div>

      <SessionEndDialog open={isEndDialogOpen} onOpenChange={setIsEndDialogOpen} onConfirm={handleConfirmEnd} sessionDuration="23분 45초" participantCount={participants.length} questionCount={6} />
    </div>
  );
}