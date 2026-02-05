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

  // session id 확정 상태 (확정되면 이후 흔들리지 않게)
  const [resolvedSessionId, setResolvedSessionId] = useState<number | null>(null);

  // 현재 사용자 ID 문자열 (identity 매칭에 사용)
  const currentUserIdStr = useMemo(() => {
    if (!user?.id && user?.id !== 0) return "";
    return String(user.id);
  }, [user?.id]);

  // 호스트 여부
  const isHost = activeSession?.hostId === user?.id;

  // group data
  const group = groupId ? getGroup(groupId) : undefined;

  // --- refs (join/leave 안정화) ---
  const joinRoomRef = useRef(joinRoom);
  const leaveRoomRef = useRef(leaveRoom);
  useEffect(() => {
    joinRoomRef.current = joinRoom;
    leaveRoomRef.current = leaveRoom;
  }, [joinRoom, leaveRoom]);

  // join이 이미 되었는지 방지
  const joinedSessionIdRef = useRef<number | null>(null);
  const didUnmountRef = useRef(false);

  // --- STT refs (녹음 버튼으로 제어) ---
  const sttWsRef = useRef<WebSocket | null>(null);
  const sttRecorderRef = useRef<MediaRecorder | null>(null);
  const sttAudioStreamRef = useRef<MediaStream | null>(null);

  const stopSttStreaming = useCallback(() => {
    // MediaRecorder stop
    try {
      if (sttRecorderRef.current && sttRecorderRef.current.state !== "inactive") {
        sttRecorderRef.current.stop();
      }
    } catch {}

    sttRecorderRef.current = null;

    // stop tracks
    if (sttAudioStreamRef.current) {
      sttAudioStreamRef.current.getTracks().forEach((t) => t.stop());
      sttAudioStreamRef.current = null;
    }

    // close ws
    if (sttWsRef.current) {
      try {
        sttWsRef.current.close();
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

  /**
   * ✅ 1) sessionId "확정" 로직:
   * - /api/groups/{groupId}/sessions/active 가 있으면 그걸 우선
   * - 없으면 URL의 sessionId 사용
   * - 둘 다 없으면 null 유지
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

        // participants 초기화: 로컬 사용자만 먼저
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
        // 실패 시에도 URL sessionId는 사용 가능하면 사용
        if (!cancelled) {
          if (sessionIdFromUrl) setResolvedSessionId(Number(sessionIdFromUrl));
        }
      }
    };

    load();

    return () => {
      cancelled = true;
    };
  }, [groupId, sessionIdFromUrl, user]);

  /**
   * ✅ 2) 세션 join (핵심)
   * - resolvedSessionId 가 확정되면 딱 1번 joinRoom 호출
   * - 언마운트 때만 leaveRoom 호출
   */
  useEffect(() => {
    if (!resolvedSessionId) return;
    if (!groupId) return;
    if (!currentUserIdStr) return;

    // 이미 같은 세션으로 join 했으면 스킵
    if (joinedSessionIdRef.current === resolvedSessionId) return;

    joinedSessionIdRef.current = resolvedSessionId;
    console.log("[InterviewRoomPage] joinRoom once with sessionId:", resolvedSessionId);

    joinRoomRef.current(String(resolvedSessionId));

    return () => {
      // ⚠️ 이 effect의 cleanup에서 leaveRoom 호출하면 “세션ID 확정 과정”에서 끊길 수 있음
      // 언마운트 cleanup에서만 leaveRoom 한다.
    };
  }, [resolvedSessionId, groupId, currentUserIdStr]);

  /**
   * ✅ 3) 언마운트 시 정리: LiveKit/Chat leave + STT stop
   */
  useEffect(() => {
    return () => {
      didUnmountRef.current = true;
      stopSttStreaming();
      leaveRoomRef.current();
    };
  }, [stopSttStreaming]);

  /**
   * ✅ LiveKit 참가자 이벤트 처리 (webrtcService 콜백)
   */
  useEffect(() => {
    // ChatContext의 participants를 Map으로 변환 (빠른 조회)
    const participantNicknameMap = new Map<number, string>();
    chatParticipants.forEach((p) => {
      participantNicknameMap.set(p.userId, p.nickname);
    });

    const handleParticipantConnected = (participantIdentity: string, participantName: string) => {
      console.log("[InterviewRoomPage] Participant connected:", participantIdentity, participantName);

      // 로컬 참가자는 제외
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
      webrtcService.onParticipantConnected(() => {});
      webrtcService.onParticipantDisconnected(() => {});
      webrtcService.onParticipantStateChanged(() => {});
    };
  }, [currentUserIdStr, messages, chatParticipants]);

  /**
   * ✅ stream 매칭: identity 기반
   */
  useEffect(() => {
    if (participants.length === 0) return;

    setParticipants((prev) => {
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
        }
      });

      return next;
    });
  }, [localStream, remoteStreams, currentUserIdStr, participants.length]);

  /**
   * ✅ END 메시지 처리: 세션 종료되면 자동 나가기 + STT 정리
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
   */
  useEffect(() => {
    if (!groupId || !user) return;

    if (!isRecording) {
      stopSttStreaming();
      return;
    }

    // 이미 켜져있으면 중복 방지
    if (sttWsRef.current || sttRecorderRef.current || sttAudioStreamRef.current) {
      return;
    }

    const participantId = String(user.id);
    const roomId = String(groupId);

    const ws = aiService.connectSTT(roomId, participantId);
    sttWsRef.current = ws;

    ws.onopen = async () => {
      console.log("[InterviewRoom] STT WebSocket Connected");
      try {
        const audioStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        sttAudioStreamRef.current = audioStream;

        // mimeType은 브라우저마다 다를 수 있으니, 실패 시 기본 생성자로 fallback
        let recorder: MediaRecorder;
        try {
          recorder = new MediaRecorder(audioStream, { mimeType: "audio/webm" });
        } catch {
          recorder = new MediaRecorder(audioStream);
        }

        sttRecorderRef.current = recorder;

        recorder.ondataavailable = (e) => {
          if (e.data.size > 0 && ws.readyState === WebSocket.OPEN) {
            ws.send(e.data);
          }
        };

        recorder.onerror = (e) => {
          console.error("[InterviewRoom] MediaRecorder error:", e);
        };

        recorder.start(250);
        console.log("[InterviewRoom] STT streaming started (250ms chunks)");
      } catch (e) {
        console.error("[InterviewRoom] Failed to start STT streaming:", e);
        toast.error("오디오 권한이 필요합니다.");
        stopSttStreaming();
        setIsRecording(false);
      }
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        console.log("[InterviewRoom] STT Message:", data);
        // 필요하면 자막/상태 업데이트 로직 추가
      } catch {
        console.log("[InterviewRoom] STT Message (raw):", event.data);
      }
    };

    ws.onerror = (err) => {
      console.error("[InterviewRoom] STT WebSocket Error:", err);
    };

    ws.onclose = () => {
      console.log("[InterviewRoom] STT WebSocket Closed");
      // close는 stopSttStreaming에서 정리되지만, 예외 종료 대비
      if (!didUnmountRef.current && isRecording) {
        // 서버/네트워크로 갑자기 끊기면 버튼 상태도 내려주기
        setIsRecording(false);
      }
      stopSttStreaming();
    };

    return () => {
      // isRecording 의존성이 바뀌거나 unmount 시
      stopSttStreaming();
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

  // 참여자: 세션 나가기
  const handleLeave = async () => {
    if (!confirm("세션에서 나가시겠습니까?")) return;

    stopSttStreaming();
    setIsRecording(false);
    leaveRoom();

    if (groupId) window.location.href = `/groups/${groupId}`;
    else navigateTo("lobby");
  };

  // 호스트: 세션 종료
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
      // END 메시지 수신 시 자동 나감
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
      setCurrentDisplay({ type: "topic", content });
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
      setCurrentDisplay({ type: "question", content });
      toast.success("새로운 질문이 생성되었습니다.");
    } catch (error) {
      console.error("Failed to generate question:", error);
      toast.error("사용 가능한 질문이 없습니다. 질문을 먼저 생성해주세요.");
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
