import { useState, useRef, useEffect, memo } from "react";
import { Avatar, AvatarFallback } from "@/app/components/ui/avatar";
import { Badge } from "@/app/components/ui/badge";
import { Mic, MicOff } from "lucide-react";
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
  stream?: MediaStream | null;
  isPinned?: boolean;
  onPin?: (id: string) => void;
  isLocal?: boolean;
}

export const VideoParticipant = memo(function VideoParticipant({
                                                                 participant,
                                                                 stream,
                                                                 isPinned = false,
                                                                 onPin,
                                                                 isLocal = false,
                                                               }: VideoParticipantProps) {
  const [isHovered, setIsHovered] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;

    // 비디오 OFF or stream 없음
    if (!stream || !participant.isVideoOn) {
      v.srcObject = null;
      streamRef.current = null;
      return;
    }

    // ✅ 핵심: stream 객체가 같아도 트랙이 바뀌면 화면 갱신이 필요하므로 매번 재설정
    v.srcObject = stream;
    streamRef.current = stream;

    const tryPlay = async () => {
      try {
        await v.play();
      } catch (_) {}
    };

    v.onloadedmetadata = () => {
      tryPlay();
    };

    tryPlay();
  }, [stream, participant.isVideoOn]);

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
              {stream ? (
                  <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted={isLocal}
                      className="w-full h-full object-cover transform scale-x-[-1]"
                  />
              ) : (
                  <div className="text-gray-500 text-sm">
                    {isLocal ? "나의 화면 (로딩중...)" : `${participant.name}의 화면 (로딩중...)`}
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
          <div className="absolute top-2 left-2 flex gap-2">
            {isLocal && <Badge className="bg-green-600">나</Badge>}
          </div>

          <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-3">
            <div className="flex items-center justify-between">
              <span className="text-white font-medium text-sm">{participant.name}</span>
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
  // stream은 비교 제외 (srcObject 갱신은 effect에서)
  return (
      prevProps.participant.id === nextProps.participant.id &&
      prevProps.participant.name === nextProps.participant.name &&
      prevProps.participant.isMuted === nextProps.participant.isMuted &&
      prevProps.participant.isVideoOn === nextProps.participant.isVideoOn &&
      prevProps.participant.isSpeaking === nextProps.participant.isSpeaking &&
      prevProps.isLocal === nextProps.isLocal &&
      prevProps.isPinned === nextProps.isPinned
  );
});
