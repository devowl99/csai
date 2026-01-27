import { Card } from "@/app/components/ui/card";
import { Button } from "@/app/components/ui/button";
import { Avatar, AvatarFallback } from "@/app/components/ui/avatar";
import { Badge } from "@/app/components/ui/badge";
import { ScrollArea } from "@/app/components/ui/scroll-area";
import { X, Mic, MicOff, Video, VideoOff, Volume2, Crown } from "lucide-react";
import { Participant } from "@/app/components/VideoParticipant";

interface InterviewParticipantsPanelProps {
  onClose: () => void;
  participants: Participant[];
}

export function InterviewParticipantsPanel({
  onClose,
  participants,
}: InterviewParticipantsPanelProps) {
  return (
    <Card className="h-full flex flex-col bg-white">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b">
        <div>
          <h3 className="font-bold text-lg">참여자</h3>
          <p className="text-sm text-gray-600">{participants.length}명</p>
        </div>
        <Button variant="ghost" size="sm" onClick={onClose}>
          <X className="size-4" />
        </Button>
      </div>

      {/* Participants List */}
      <ScrollArea className="flex-1 p-4">
        <div className="space-y-2">
          {participants.map((participant) => (
            <div
              key={participant.id}
              className="p-3 rounded-lg border bg-white hover:bg-gray-50 transition-colors"
            >
              <div className="flex items-center gap-3">
                {/* Avatar */}
                <Avatar className="size-10">
                  <AvatarFallback
                    className={
                      participant.role === "interviewer"
                        ? "bg-purple-100 text-purple-700"
                        : "bg-blue-100 text-blue-700"
                    }
                  >
                    {participant.name.charAt(0)}
                  </AvatarFallback>
                </Avatar>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <p className="font-medium text-sm text-gray-900 truncate">
                      {participant.name}
                    </p>
                    {participant.id === "1" && (
                      <Crown className="size-3 text-yellow-600 flex-shrink-0" />
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge
                      variant="outline"
                      className={`text-xs ${
                        participant.role === "interviewer"
                          ? "border-purple-300 text-purple-700"
                          : "border-blue-300 text-blue-700"
                      }`}
                    >
                      {participant.role === "interviewer" ? "면접관" : "면접자"}
                    </Badge>
                    {participant.isSpeaking && (
                      <Badge className="text-xs bg-green-100 text-green-700">
                        발표 중
                      </Badge>
                    )}
                  </div>
                </div>

                {/* Status Icons */}
                <div className="flex items-center gap-2">
                  {participant.isMuted ? (
                    <MicOff className="size-4 text-red-500" />
                  ) : (
                    <Mic className="size-4 text-gray-600" />
                  )}
                  {participant.isVideoOn ? (
                    <Video className="size-4 text-gray-600" />
                  ) : (
                    <VideoOff className="size-4 text-gray-400" />
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </ScrollArea>

      {/* Footer Info */}
      <div className="p-4 border-t bg-gray-50">
        <div className="space-y-2 text-xs text-gray-600">
          <div className="flex items-center gap-2">
            <Crown className="size-3 text-yellow-600" />
            <span>그룹장</span>
          </div>
          <div className="flex items-center gap-2">
            <Mic className="size-3" />
            <span>마이크 켜짐</span>
            <span className="mx-1">•</span>
            <MicOff className="size-3 text-red-500" />
            <span>마이크 꺼짐</span>
          </div>
          <div className="flex items-center gap-2">
            <Video className="size-3" />
            <span>비디오 켜짐</span>
            <span className="mx-1">•</span>
            <VideoOff className="size-3 text-gray-400" />
            <span>비디오 꺼짐</span>
          </div>
        </div>
      </div>
    </Card>
  );
}
