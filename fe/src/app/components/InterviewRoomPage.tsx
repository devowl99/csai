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
  const { messages, participants: chatParticipants, disconnect } = useChat();
  
  // URL 파라미터에서 groupId, sessionId 추출
  const { groupId } = useParams<{ groupId: string }>();
  const [searchParams] = useSearchParams();
  const sessionIdFromUrl = searchParams.get('sessionId');
  
  // State 선언 (useEffect보다 먼저 선언되어야 함)
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOn, setIsVideoOn] = useState(true);
  const [isRecording, setIsRecording] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isEndDialogOpen, setIsEndDialogOpen] = useState(false);
  const [activeSession, setActiveSession] = useState<ActiveSessionResponse | null>(null);
  const [currentSessionId, setCurrentSessionId] = useState<number | null>(null);
  
  // 현재 사용자 ID를 문자열로 변환 (일관성 유지) - useEffect보다 먼저 선언
  const currentUserIdStr = user?.id?.toString() || (user?.id ? String(user?.id) : '');
  
  const {
    joinRoom,
    leaveRoom,
    localStream,
    remoteStreams,
    toggleAudio: rtcToggleAudio,
    toggleVideo: rtcToggleVideo
  } = useWebRTC();

  // joinRoom, leaveRoom을 ref로 저장하여 안정적인 참조 유지
  const joinRoomRef = useRef(joinRoom);
  const leaveRoomRef = useRef(leaveRoom);
  
  useEffect(() => {
    joinRoomRef.current = joinRoom;
    leaveRoomRef.current = leaveRoom;
  }, [joinRoom, leaveRoom]);

  // 로그인 체크 - 로그인하지 않은 경우 홈으로 리다이렉트
  useEffect(() => {
    if (!isLoggedIn) {
      alert("로그인이 필요합니다.");
      navigateTo("home");
    }
  }, [isLoggedIn, navigateTo]);

  // Join Room when sessionId is available
  useEffect(() => {
    const sessionId = currentSessionId || (sessionIdFromUrl ? Number(sessionIdFromUrl) : null);
    
    if (sessionId) {
      console.log('[InterviewRoomPage] Joining room with sessionId:', sessionId);
      joinRoomRef.current(sessionId.toString());
    }
    
    return () => {
      leaveRoomRef.current();
    };
  }, [currentSessionId, sessionIdFromUrl]);

  // Get group data
  const group = groupId ? getGroup(groupId) : undefined;

  // Load active session (participants는 LiveKit 이벤트로 관리)
  useEffect(() => {
    const loadData = async () => {
      if (groupId) {
        try {
          const [detail, sessionData] = await Promise.all([
            groupService.getGroupDetail(groupId),
            sessionService.getActiveSession(Number(groupId))
          ]);
          
          // 그룹 멤버 전체를 participants로 초기화하지 않음
          // 실제 세션 참가자는 LiveKit ParticipantConnected 이벤트로 추가됨
          // 초기에는 로컬 참가자만 추가
          if (user) {
            const userIdStr = user?.id?.toString() || String(user?.id);
            setParticipants([{
              id: userIdStr,
              name: user.nickname || '나',
              role: detail.members.find(m => m.id === userIdStr)?.role === "leader" ? "interviewer" : "interviewee",
              isMuted: false,
              isVideoOn: true,
              isSpeaking: false,
            }]);
          } else {
            setParticipants([]);
          }
          
          if (sessionData) {
            setActiveSession(sessionData);
            setCurrentSessionId(sessionData.sessionId);
          } else if (sessionIdFromUrl) {
            // URL에서 받은 sessionId가 있으면 사용
            setCurrentSessionId(Number(sessionIdFromUrl));
          }
        } catch (error) {
          console.error("Failed to load group data:", error);
        }
      }
    };
    loadData();
  }, [groupId, sessionIdFromUrl, user]);

  // ✅ HTML 로직과 동일: LiveKit 참가자 이벤트 처리
  useEffect(() => {
    // ChatContext의 participants를 Map으로 변환 (빠른 조회)
    const participantNicknameMap = new Map<number, string>();
    chatParticipants.forEach((p) => {
      participantNicknameMap.set(p.userId, p.nickname);
    });

    const handleParticipantConnected = (participantIdentity: string, participantName: string) => {
      console.log('[InterviewRoomPage] Participant connected:', participantIdentity, participantName);
      
      // ✅ HTML의 isLocal 체크와 동일: 로컬 참가자는 원격 타일 만들지 않음
      if (participantIdentity === currentUserIdStr) {
        return;
      }
      
      // ✅ HTML 로직과 동일: participantIdentity는 userId 문자열
      // ChatContext의 participants에서 닉네임 찾기 (가장 우선)
      const userId = Number(participantIdentity);
      const nickname = participantNicknameMap.get(userId) || 
        messages.find(
          (msg: Message) => isSystemMessage(msg) && msg.type === 'ENTER' && 
          (msg.userId === userId || msg.userId === Number(participantIdentity) || String(msg.userId) === participantIdentity)
        )?.nickname || 
        participantName || 
        participantIdentity;
      
      setParticipants((prev: Participant[]) => {
        // ✅ HTML 로직과 동일: 이미 존재하는지 확인
        if (prev.find((p: Participant) => p.id === participantIdentity)) {
          return prev;
        }
        
        // ✅ HTML의 ensureRemoteContainer와 동일: 새 참가자 추가
        return [...prev, {
          id: participantIdentity, // userId 문자열
          name: nickname,
          role: "interviewee",
          isMuted: false,
          isVideoOn: true,
          isSpeaking: false,
        }];
      });
    };

    const handleParticipantDisconnected = (participantIdentity: string) => {
      console.log('[InterviewRoomPage] Participant disconnected:', participantIdentity);
      // ✅ HTML의 removeParticipantContainer와 동일
      setParticipants((prev: Participant[]) => prev.filter((p: Participant) => p.id !== participantIdentity));
    };

    // ✅ HTML의 syncRemoteUIFromParticipant 로직과 동일: 참가자 상태 실시간 업데이트
    const handleParticipantStateChanged = (participantIdentity: string, isMuted: boolean, isVideoOn: boolean) => {
      setParticipants((prev: Participant[]) => 
        prev.map((p: Participant) => 
          p.id === participantIdentity 
            ? { ...p, isMuted, isVideoOn }
            : p
        )
      );
    };

    // webrtcService 콜백 등록
    webrtcService.onParticipantConnected(handleParticipantConnected);
    webrtcService.onParticipantDisconnected(handleParticipantDisconnected);
    webrtcService.onParticipantStateChanged(handleParticipantStateChanged);

    // Cleanup
    return () => {
      webrtcService.onParticipantConnected(() => {});
      webrtcService.onParticipantDisconnected(() => {});
      webrtcService.onParticipantStateChanged(() => {});
    };
  }, [user, currentUserIdStr, messages, chatParticipants]); // chatParticipants 추가

  // Sync streams to participants - HTML의 identity 기반 매칭 로직과 동일
  useEffect(() => {
    if (participants.length === 0) return;

    setParticipants((prev) => {
      const newParticipants = [...prev];

      // Update local participant
      const localIdx = newParticipants.findIndex(p => p.id === currentUserIdStr);
      if (localIdx !== -1) {
        newParticipants[localIdx] = {
          ...newParticipants[localIdx],
          stream: localStream,
          isVideoOn: !!localStream,
        };
      }

      // Update remote participants - identity 기반 직접 매칭 (HTML 로직과 동일)
      newParticipants.forEach((participant, idx) => {
        if (participant.id !== currentUserIdStr) {
          // identity로 직접 스트림 찾기
          const stream = remoteStreams.get(participant.id);
          newParticipants[idx] = {
            ...participant,
            stream: stream || null,
            isVideoOn: !!stream,
          };
        }
      });

      return newParticipants;
    });
  }, [localStream, remoteStreams, currentUserIdStr]);

  // 주제/질문 상태
  const [currentTopic, setCurrentTopic] = useState<string>("");
  const [currentQuestion, setCurrentQuestion] = useState<string>("");

  // STT & Analysis State
  const [sttSocket, setSttSocket] = useState<WebSocket | null>(null);
  const [analysisResult, setAnalysisResult] = useState<any>(null);

  // 세션 호스트 여부 확인 (세션을 시작한 사람인지 확인)
  const isHost = activeSession?.hostId === user?.id;

  // END 메시지 처리: 세션이 종료되면 자동으로 나가기
  useEffect(() => {
    const endMessage = messages.find((msg: Message) => 
      isSystemMessage(msg) && msg.type === 'END'
    );
    
    if (endMessage) {
      console.log('[InterviewRoomPage] END message received, leaving session...');
      leaveRoom();
      disconnect();
      
      // 그룹 상세로 돌아가기
      setTimeout(() => {
        if (groupId) {
          window.location.href = `/groups/${groupId}`;
        } else {
          navigateTo("lobby");
        }
      }, 1000);
    }
  }, [messages, leaveRoom, disconnect, groupId, navigateTo]);

  // [New] STT WebSocket Connection & Audio Streaming
  useEffect(() => {
    if (!groupId || !user) return;

    // 1. Connect to AI STT WebSocket
    const participantId = user.id.toString();
    const roomId = groupId;
    const ws = aiService.connectSTT(roomId, participantId);

    ws.onopen = () => {
      console.log("[InterviewRoom] STT WebSocket Connected");
      setSttSocket(ws);
    };

    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      console.log("[InterviewRoom] STT Message:", data);
      // Optional: Show subtitles
    };

    ws.onerror = (err) => {
      console.error("[InterviewRoom] STT WebSocket Error:", err);
    };

    // 2. Start Audio Recording & Streaming
    let mediaRecorder: MediaRecorder | null = null;
    let audioStream: MediaStream | null = null;

    const startStreaming = async () => {
      try {
        audioStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaRecorder = new MediaRecorder(audioStream, { mimeType: 'audio/webm' });

        mediaRecorder.ondataavailable = (e) => {
          if (e.data.size > 0 && ws.readyState === WebSocket.OPEN) {
            ws.send(e.data); // Send raw audio chunk
          }
        };

        mediaRecorder.start(250); // Send chunks every 250ms
      } catch (e) {
        console.error("Failed to start audio streaming", e);
      }
    };

    startStreaming();

    return () => {
      if (ws) ws.close();
      if (mediaRecorder) mediaRecorder.stop();
      if (audioStream) audioStream.getTracks().forEach(track => track.stop());
    };
  }, [groupId, user]);

  const handleToggleMic = () => {
    setIsMuted((prev) => {
      const newState = !prev;
      rtcToggleAudio(); // Call WebRTC context method
      // Update local participant's muted state
      setParticipants((participants) =>
        participants.map((p) => {
          if (p.id === currentUserIdStr) {
            return { ...p, isMuted: newState };
          }
          return p;
        })
      );
      return newState;
    });
  };

  const handleToggleVideo = () => {
    setIsVideoOn((prev) => {
      const newState = !prev;
      rtcToggleVideo(); // Call WebRTC context method
      // Update local participant's video state
      setParticipants((participants) =>
        participants.map((p) => {
          if (p.id === currentUserIdStr) {
            return { ...p, isVideoOn: newState };
          }
          return p;
        })
      );
      return newState;
    });
  };

  const handleToggleRecording = () => setIsRecording(!isRecording);
  const handleToggleChat = () => setIsChatOpen(!isChatOpen);

  // 참여자용: 세션 나가기
  const handleLeave = async () => {
    if (!confirm("세션에서 나가시겠습니까?")) {
      return;
    }
    
    leaveRoom();
    // 그룹 상세로 돌아가기
    if (groupId) {
      window.location.href = `/groups/${groupId}`;
    } else {
      navigateTo("lobby");
    }
  };

  // 호스트용: 세션 종료
  const handleEndSession = () => {
    setIsEndDialogOpen(true);
  };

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
      // 세션 종료 API 호출 (END 메시지 브로드캐스트)
      await sessionService.endSession(Number(groupId), currentSessionId);
      toast.success("세션이 종료되었습니다.");
      
      setIsEndDialogOpen(false);
      
      // END 메시지를 받아서 자동으로 나가도록 함 (다른 참가자들과 동일하게 처리)
      // handleConfirmEnd에서는 바로 나가지 않고, END 메시지 수신 시 자동 처리되도록 함
      // 호스트도 END 메시지를 받아서 처리하므로 다른 참가자들과 동일하게 나가짐
    } catch (error: any) {
      console.error("Failed to end session:", error);
      toast.error("세션 종료에 실패했습니다: " + (error.message || "알 수 없는 오류"));
      setIsEndDialogOpen(false);
    }
  };

  const handleGenerateTopic = async () => {
    if (!groupId) return;

    try {
      // AI를 통한 주제 생성 (API 연동)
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
      // AI를 통한 질문 생성 (API 연동)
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
      {/* 주제 반투명 창 */}
      {currentTopic && (
        <div className={cn(
          "absolute top-4 left-4 z-20 transition-all duration-300",
          isChatOpen ? "w-[calc((100%-20rem-2rem)/2)]" : "w-[calc(50%-2rem)]"
        )}>
          <div className="bg-red-500/30 backdrop-blur-lg text-white px-6 py-4 rounded-lg shadow-lg flex items-center justify-between">
            <div className="flex items-center gap-3 flex-1">
              <Sparkles className="size-5 flex-shrink-0 drop-shadow-md" />
              <div>
                <p className="text-xs font-semibold mb-1 drop-shadow-md">면접 주제</p>
                <p className="text-lg font-bold drop-shadow-md">{currentTopic}</p>
              </div>
            </div>
            <Button
              variant="ghost"
              size="sm"
              className="text-white hover:bg-white/20"
              onClick={() => setCurrentTopic("")}
            >
              <X className="size-4" />
            </Button>
          </div>
        </div>
      )}

      {/* 질문 반투명 창 */}
      {currentQuestion && (
        <div className={cn(
          "absolute top-4 z-20 transition-all duration-300",
          isChatOpen ? "right-[21rem] w-[calc((100%-20rem-2rem)/2)]" : "right-4 w-[calc(50%-2rem)]"
        )}>
          <div className="bg-blue-500/30 backdrop-blur-lg text-white px-6 py-4 rounded-lg shadow-lg flex items-center justify-between">
            <div className="flex items-center gap-3 flex-1">
              <HelpCircle className="size-5 flex-shrink-0 drop-shadow-md" />
              <div>
                <p className="text-xs font-semibold mb-1 drop-shadow-md">면접 질문</p>
                <p className="text-lg font-bold drop-shadow-md">{currentQuestion}</p>
              </div>
            </div>
            <Button
              variant="ghost"
              size="sm"
              className="text-white hover:bg-white/20"
              onClick={() => setCurrentQuestion("")}
            >
              <X className="size-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Right Sidebar - Chat (absolute to cover header too) */}
      {isChatOpen && (
        <div className="w-80 border-l border-gray-700 flex flex-col absolute right-0 top-0 bottom-20 z-30 bg-gray-800">
          <StompChat sessionId={currentSessionId || (sessionIdFromUrl ? Number(sessionIdFromUrl) : 1)} onClose={handleToggleChat} />
        </div>
      )}

      {/* Top Bar */}
      <div className="flex items-center justify-between px-4 py-3 bg-gray-800 border-b border-gray-700 relative z-10">
        <div className="flex items-center gap-4">
          <h1 className="text-lg font-bold text-white">
            {group?.title || "면접 스터디"}
          </h1>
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
                onPin={() => { }}
                isLocal={participant.id === currentUserIdStr}
              />
            ))}
          </div>
        </div>
      </div>

      {/* 주제/질문 생성 버튼 (방장만 표시) */}
      {isHost && (
        <div className="absolute bottom-24 left-1/2 -translate-x-1/2 z-10 flex gap-3">
          <Button
            onClick={handleGenerateTopic}
            className="gap-2 bg-red-600 hover:bg-red-700 shadow-lg"
          >
            <Sparkles className="size-4" />
            주제 생성
          </Button>
          <Button
            onClick={handleGenerateQuestion}
            className="gap-2 bg-blue-600 hover:bg-blue-700 shadow-lg"
          >
            <HelpCircle className="size-4" />
            질문 생성
          </Button>
        </div>
      )}

      {/* Bottom Controls */}
      <div className="flex items-center justify-center gap-4 p-4 bg-gray-900 border-t border-gray-800 relative z-40">
        {/* 중앙 컨트롤 */}
        <div className="flex items-center gap-3">
          {/* 음소거 */}
          <Button
            size="icon"
            variant={isMuted ? "destructive" : "secondary"}
            className={cn(
              "size-12 rounded-full",
              !isMuted && "bg-gray-700 hover:bg-gray-600 text-white"
            )}
            onClick={handleToggleMic}
          >
            {isMuted ? <MicOff className="size-5" /> : <Mic className="size-5" />}
          </Button>

          {/* 비디오 끄기 */}
          <Button
            size="icon"
            variant={!isVideoOn ? "destructive" : "secondary"}
            className={cn(
              "size-12 rounded-full",
              isVideoOn && "bg-gray-700 hover:bg-gray-600 text-white"
            )}
            onClick={handleToggleVideo}
          >
            {isVideoOn ? <Video className="size-5" /> : <VideoOff className="size-5" />}
          </Button>

          {/* 녹음/정지 */}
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
            {isRecording ? (
              <Square className="size-5 fill-current" />
            ) : (
              <Circle className="size-6 fill-red-600 text-red-600" />
            )}
          </Button>

          {/* 호스트: 세션 종료 / 참여자: 세션 나가기 */}
          {isHost ? (
            <Button
              size="icon"
              variant="destructive"
              className="size-12 rounded-full"
              onClick={handleEndSession}
            >
              <PhoneOff className="size-5" />
            </Button>
          ) : (
            <Button
              size="icon"
              variant="destructive"
              className="size-12 rounded-full"
              onClick={handleLeave}
            >
              <PhoneOff className="size-5" />
            </Button>
          )}
        </div>

        {/* 오른쪽 하단 - 채팅, 설정 */}
        <div className="absolute right-4 bottom-4 flex gap-2">
          {/* 채팅 */}
          <Button
            size="icon"
            variant="secondary"
            className={cn(
              "size-11 rounded-full",
              isChatOpen
                ? "bg-blue-600 hover:bg-blue-700 text-white"
                : "bg-gray-700 hover:bg-gray-600 text-white"
            )}
            onClick={handleToggleChat}
          >
            <MessageSquare className="size-5" />
          </Button>

          {/* 설정 */}
          <Button
            size="icon"
            variant="secondary"
            className="size-11 rounded-full bg-gray-700 hover:bg-gray-600 text-white"
          >
            <Settings className="size-5" />
          </Button>
        </div>
      </div>

      {/* Session End Dialog */}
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