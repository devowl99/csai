import { useState } from "react";
import { Avatar, AvatarFallback } from "@/app/components/ui/avatar";
import { Badge } from "@/app/components/ui/badge";
import { Mic, MicOff, Volume2, VolumeX, Pin } from "lucide-react";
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

export function VideoParticipant({
  participant,
  isPinned = false,
  onPin,
  isLocal = false,
}: VideoParticipantProps) {
  const [isHovered, setIsHovered] = useState(false);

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
              ref={(ref) => {
                if (ref) {
                  ref.srcObject = participant.stream!;
                }
              }}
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

        {/* Pin button */}
        {onPin && (isHovered || isPinned) && (
          <button
            className="absolute top-2 right-2 p-2 bg-black/50 hover:bg-black/70 rounded-lg transition-colors pointer-events-auto"
            onClick={() => onPin(participant.id)}
          >
            <Pin className={cn("size-4 text-white", isPinned && "fill-current")} />
          </button>
        )}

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
}