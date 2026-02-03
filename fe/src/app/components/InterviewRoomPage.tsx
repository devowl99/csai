import { useState, useEffect } from "react";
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

import { useWebRTC } from "@/app/contexts/WebRTCContext";

import { groupService } from "@/services/groupService";
import { aiService } from "@/services/aiService";
import { GroupMember } from "@/types/api";

export function InterviewRoomPage() {
  const { isLoggedIn, user } = useAuth();
  const { navigateTo, selectedGroupId } = useNavigation();
  const { getGroup } = useGroups();
  const {
    joinRoom,
    leaveRoom,
    localStream,
    remoteStreams,
    toggleAudio: rtcToggleAudio,
    toggleVideo: rtcToggleVideo
  } = useWebRTC();

  // 로그인 체크 - 로그인하지 않은 경우 홈으로 리다이렉트
  useEffect(() => {
    if (!isLoggedIn) {
      alert("로그인이 필요합니다.");
      navigateTo("home");
    }
  }, [isLoggedIn, navigateTo]);

  // Join Room on mount
  useEffect(() => {
    if (selectedGroupId) {
      joinRoom(selectedGroupId.toString());
    }
    return () => {
      leaveRoom();
    };
  }, [selectedGroupId]);

  // Get group data
  const group = selectedGroupId ? getGroup(selectedGroupId) : undefined;

  const [participants, setParticipants] = useState<Participant[]>([]);
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOn, setIsVideoOn] = useState(true);
  const [isRecording, setIsRecording] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isEndDialogOpen, setIsEndDialogOpen] = useState(false);

  // Load members and initialize participants
  useEffect(() => {
    const loadMembers = async () => {
      if (selectedGroupId) {
        try {
          const detail = await groupService.getGroupDetail(selectedGroupId);
          const initialParticipants: Participant[] = detail.members.map((member, index) => ({
            id: member.id,
            name: member.name,
            role: member.role === "leader" ? "interviewer" : "interviewee",
            isMuted: false,
            isVideoOn: true,
            isSpeaking: false,
          }));
          setParticipants(initialParticipants);
        } catch (error) {
          console.error("Failed to load group members:", error);
        }
      }
    };
    loadMembers();
  }, [selectedGroupId]);

  // Sync streams to participants
  useEffect(() => {
    if (participants.length === 0) return;

    setParticipants((prev) => {
      const newParticipants = [...prev];

      // Update local participant keying off authenticated user ID
      const userIdStr = user?.id.toString();
      const localIdx = newParticipants.findIndex(p => p.id === userIdStr);

      if (localIdx !== -1) {
        newParticipants[localIdx] = {
          ...newParticipants[localIdx],
          stream: localStream,
          isVideoOn: !!localStream,
        };
      }

      // Update remote participants
      const remoteParticipantsIndices = newParticipants
        .map((p, idx) => ({ ...p, originalIdx: idx }))
        .filter(p => p.id !== userIdStr)
        .map(p => p.originalIdx);

      remoteParticipantsIndices.forEach((pIdx, streamIdx) => {
        const stream = remoteStreams[streamIdx];
        if (newParticipants[pIdx]) {
          newParticipants[pIdx] = {
            ...newParticipants[pIdx],
            stream: stream || null,
            isVideoOn: !!stream,
          };
        }
      });

      return newParticipants;
    });
  }, [localStream, remoteStreams, user?.id]);

  // 주제/질문 상태
  const [currentTopic, setCurrentTopic] = useState<string>("");
  const [currentQuestion, setCurrentQuestion] = useState<string>("");

  // STT & Analysis State
  const [sttSocket, setSttSocket] = useState<WebSocket | null>(null);
  const [analysisResult, setAnalysisResult] = useState<any>(null);

  // 방장 여부 확인 (나의 ID가 leader 역할인지 확인)
  const isHost = participants.some(p => p.id === user?.id.toString() && p.role === "interviewer"); // Note: Role logic might need adjustment based on how 'leader' is mapped.
  // OR better: check against group creator if available in group context, but participant list role is more direct for room logic.
  // Actually, let's use the role from participants list which is derived from GroupDetail where we mapped leader->interviewer?
  // Wait, in loadMembers: role: index % 2 === 0 ? "interviewer" : "interviewee" <- This is MOCK logic in InterviewRoomPage!
  // We need to fix loadMembers to use real roles first.

  // [New] STT WebSocket Connection & Audio Streaming
  useEffect(() => {
    if (!selectedGroupId || !user) return;

    // 1. Connect to AI STT WebSocket
    const participantId = user.id.toString();
    const roomId = selectedGroupId.toString();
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
  }, [selectedGroupId, user]);

  const handleToggleMic = () => {
    setIsMuted(!isMuted);
    rtcToggleAudio(); // Call WebRTC context method
    // Update local participant's muted state
    setParticipants((prev) =>
      prev.map((p) => (p.id === "2" ? { ...p, isMuted: !isMuted } : p))
    );
  };

  const handleToggleVideo = () => {
    setIsVideoOn(!isVideoOn);
    rtcToggleVideo(); // Call WebRTC context method
    // Update local participant's video state
    setParticipants((prev) =>
      prev.map((p) => (p.id === "2" ? { ...p, isVideoOn: !isVideoOn } : p))
    );
  };

  const handleToggleRecording = () => setIsRecording(!isRecording);
  const handleToggleChat = () => setIsChatOpen(!isChatOpen);

  const handleLeave = () => {
    setIsEndDialogOpen(true);
  };

  const handleConfirmEnd = async () => {
    if (selectedGroupId) {
      try {
        toast.info("AI 면접 분석을 요청중입니다...");
        // 1. Trigger AI Analysis
        const result = await aiService.analyzeRoom(selectedGroupId.toString());
        setAnalysisResult(result);

        // 2. Save Report (Future BE)
        await aiService.saveReport(result);
        toast.success("면접 분석이 완료되었습니다!");
      } catch (e) {
        console.error("Analysis failed:", e);
        toast.error("분석 요청 실패 (AI 서버 확인 필요)");
      }
    }

    leaveRoom();
    setIsEndDialogOpen(false);
    navigateTo("mypage");
  };

  const handleGenerateTopic = async () => {
    if (!selectedGroupId) return;

    try {
      // AI를 통한 주제 생성 (API 연동)
      const { content } = await aiService.consumeTopic(Number(selectedGroupId));
      setCurrentTopic(content);
      toast.success("새로운 주제가 생성되었습니다.");
    } catch (error) {
      console.error("Failed to generate topic:", error);
      toast.error("사용 가능한 주제가 없습니다. 주제를 먼저 생성해주세요.");
    }
  };

  const handleGenerateQuestion = async () => {
    if (!selectedGroupId) return;

    try {
      // AI를 통한 질문 생성 (API 연동)
      const { content } = await aiService.consumeQuestion(Number(selectedGroupId));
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
          <StompChat sessionId={Number(selectedGroupId) || 1} onClose={handleToggleChat} />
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
                isLocal={participant.id === "2"}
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

          {/* 나가기 */}
          <Button
            size="icon"
            variant="destructive"
            className="size-12 rounded-full"
            onClick={handleLeave}
          >
            <PhoneOff className="size-5" />
          </Button>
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