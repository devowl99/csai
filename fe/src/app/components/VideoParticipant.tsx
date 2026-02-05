import { useState, useRef, useEffect, memo } from "react";
import { Avatar, AvatarFallback } from "@/app/components/ui/avatar";
import { Badge } from "@/app/components/ui/badge";
import { Mic, MicOff, Volume2, VolumeX } from "lucide-react";
import { cn } from "@/lib/utils";

export interface Participant {
  id: string;
  name: string;
  role: "interviewer" | "interviewee";
  isMuted: boolean;
  isVideoOn: boolean;
  isSpeaking: boolean;
  stream?: MediaStream | null;
}

interface VideoParticipantProps {
  participant: Participant;
  isPinned?: boolean;
  onPin?: (id: string) => void;
  isLocal?: boolean;
}

export const VideoParticipant = memo(function VideoParticipant({
  participant,
  isPinned = false,
  onPin,
  isLocal = false,
}: VideoParticipantProps) {
  const [isHovered, setIsHovered] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // stream이 실제로 변경될 때만 srcObject 업데이트 (깜빡임 방지)
  useEffect(() => {
    if (videoRef.current && participant.stream) {
      // stream이 실제로 변경된 경우에만 설정
      if (streamRef.current !== participant.stream) {
        videoRef.current.srcObject = participant.stream;
        streamRef.current = participant.stream;
      }
    } else if (videoRef.current && !participant.stream) {
      // stream이 없어진 경우
      videoRef.current.srcObject = null;
      streamRef.current = null;
    }
  }, [participant.stream]);

  return (
    <div
      className={cn(
        "relative bg-gray-900 rounded-lg overflow-hidden group",
        participant.isSpeaking && "ring-4 ring-green-500",
        isPinned && "ring-4 ring-blue-500"
      )}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Video or Avatar */}
      {participant.isVideoOn ? (
        <div className="w-full h-full bg-gray-800 flex items-center justify-center relative">
          {participant.stream ? (
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted={isLocal} // Local video should be muted to prevent feedback
              className="w-full h-full object-cover transform scale-x-[-1]" // Mirror effect
            />
          ) : (
            <div className="text-gray-500 text-sm">
              {isLocal ? "나의 화면 (로딩중...)" : `${participant.name}의 화면`}
            </div>
          )}
        </div>
      ) : (
        <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-blue-900 to-purple-900">
          <Avatar className="size-20">
            <AvatarFallback className="bg-blue-600 text-white text-2xl">
              {participant.name.charAt(0)}
            </AvatarFallback>
          </Avatar>
        </div>
      )}

      {/* Overlay Info */}
      <div className="absolute inset-0 pointer-events-none">
        {/* Top badges */}
        <div className="absolute top-2 left-2 flex gap-2">
          {isLocal && (
            <Badge className="bg-green-600">나</Badge>
          )}
        </div>


        {/* Bottom info bar */}
        <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-3">
          <div className="flex items-center justify-between">
            <span className="text-white font-medium text-sm">
              {participant.name}
            </span>
            <div className="flex items-center gap-2">
              {participant.isMuted ? (
                <MicOff className="size-4 text-red-500" />
              ) : (
                <Mic className="size-4 text-white" />
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}, (prevProps, nextProps) => {
  // 메모이제이션 비교: stream 참조가 같으면 리렌더링 방지
  return (
    prevProps.participant.id === nextProps.participant.id &&
    prevProps.participant.name === nextProps.participant.name &&
    prevProps.participant.isMuted === nextProps.participant.isMuted &&
    prevProps.participant.isVideoOn === nextProps.participant.isVideoOn &&
    prevProps.participant.isSpeaking === nextProps.participant.isSpeaking &&
    prevProps.participant.stream === nextProps.participant.stream && // stream 참조 비교
    prevProps.isLocal === nextProps.isLocal &&
    prevProps.isPinned === nextProps.isPinned
  );
});