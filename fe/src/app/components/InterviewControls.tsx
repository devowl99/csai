import { useState } from "react";
import { Button } from "@/app/components/ui/button";
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  MonitorUp,
  Settings,
  PhoneOff,
  MessageSquare,
  Users,
  FileText,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface InterviewControlsProps {
  onToggleMic: () => void;
  onToggleVideo: () => void;
  onToggleScreenShare: () => void;
  onToggleChat: () => void;
  onToggleParticipants: () => void;
  onLeave: () => void;
  isMuted: boolean;
  isVideoOn: boolean;
  isScreenSharing: boolean;
  isChatOpen: boolean;
  isParticipantsOpen: boolean;
}

export function InterviewControls({
  onToggleMic,
  onToggleVideo,
  onToggleScreenShare,
  onToggleChat,
  onToggleParticipants,
  onLeave,
  isMuted,
  isVideoOn,
  isScreenSharing,
  isChatOpen,
  isParticipantsOpen,
}: InterviewControlsProps) {
  return (
    <div className="flex items-center justify-between gap-4 p-4 bg-gray-900 border-t border-gray-800">
      {/* Left controls */}
      <div className="flex items-center gap-2">
        <Button
          size="lg"
          variant={isMuted ? "destructive" : "secondary"}
          className={cn(
            "gap-2",
            !isMuted && "bg-gray-700 hover:bg-gray-600 text-white"
          )}
          onClick={onToggleMic}
        >
          {isMuted ? <MicOff className="size-5" /> : <Mic className="size-5" />}
          {isMuted ? "음소거 해제" : "음소거"}
        </Button>

        <Button
          size="lg"
          variant={!isVideoOn ? "destructive" : "secondary"}
          className={cn(
            "gap-2",
            isVideoOn && "bg-gray-700 hover:bg-gray-600 text-white"
          )}
          onClick={onToggleVideo}
        >
          {isVideoOn ? <Video className="size-5" /> : <VideoOff className="size-5" />}
          {isVideoOn ? "비디오 끄기" : "비디오 켜기"}
        </Button>
      </div>

      {/* Center controls */}
      <div className="flex items-center gap-2">
        <Button
          size="lg"
          variant="secondary"
          className={cn(
            "gap-2",
            isScreenSharing
              ? "bg-blue-600 hover:bg-blue-700 text-white"
              : "bg-gray-700 hover:bg-gray-600 text-white"
          )}
          onClick={onToggleScreenShare}
        >
          <MonitorUp className="size-5" />
          {isScreenSharing ? "공유 중지" : "화면 공유"}
        </Button>

        <Button
          size="lg"
          variant="secondary"
          className={cn(
            "gap-2",
            isChatOpen
              ? "bg-blue-600 hover:bg-blue-700 text-white"
              : "bg-gray-700 hover:bg-gray-600 text-white"
          )}
          onClick={onToggleChat}
        >
          <MessageSquare className="size-5" />
          채팅
        </Button>

        <Button
          size="lg"
          variant="secondary"
          className={cn(
            "gap-2",
            isParticipantsOpen
              ? "bg-blue-600 hover:bg-blue-700 text-white"
              : "bg-gray-700 hover:bg-gray-600 text-white"
          )}
          onClick={onToggleParticipants}
        >
          <Users className="size-5" />
          참여자
        </Button>
      </div>

      {/* Right controls */}
      <div className="flex items-center gap-2">
        <Button
          size="lg"
          variant="secondary"
          className="gap-2 bg-gray-700 hover:bg-gray-600 text-white"
        >
          <Settings className="size-5" />
          설정
        </Button>

        <Button
          size="lg"
          variant="destructive"
          className="gap-2"
          onClick={onLeave}
        >
          <PhoneOff className="size-5" />
          나가기
        </Button>
      </div>
    </div>
  );
}