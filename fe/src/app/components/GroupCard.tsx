import { memo } from "react";
import { toast } from "sonner";
import { Card } from "@/app/components/ui/card";
import { Badge } from "@/app/components/ui/badge";
import { Button } from "@/app/components/ui/button";
import { Users, User, UserPlus } from "lucide-react";
import { useNavigation } from "@/app/contexts/NavigationContext";

export interface Group {
  id: string;
  title: string;
  description: string;
  categories: string[];
  currentMembers: number;
  maxMembers: number;
  createdBy: string;
  createdAt: string;
  status: "recruiting" | "full" | "in-progress";
}

interface GroupCardProps {
  group: Group;
  onJoinRequest: (groupId: string) => void;
  isLoggedIn: boolean;
  onLoginRequired?: () => void;
}

export const GroupCard = memo(function GroupCard({ group, onJoinRequest, isLoggedIn, onLoginRequired }: GroupCardProps) {
  const { navigateTo, setSelectedGroupId } = useNavigation();

  const getStatusBadge = () => {
    switch (group.status) {
      case "recruiting":
        return <Badge className="bg-green-500">모집 중</Badge>;
      case "full":
        return <Badge variant="secondary">모집 완료</Badge>;
      case "in-progress":
        return <Badge className="bg-blue-500">진행 중</Badge>;
      default:
        return null;
    }
  };

  const isFull = group.currentMembers >= group.maxMembers;
  const isInProgress = group.status === "in-progress";

  const handleCardClick = () => {
    // [수정] 백엔드 필드인 groupId와 프론트엔드 필드인 id 모두를 지원하도록 수정
    const actualId = group.id || (group as any).groupId;
    
    if (!actualId) {
      console.error("Invalid Group ID:", group);
      return;
    }

    setSelectedGroupId(actualId.toString());
    navigateTo(`/groups/${actualId}`);
  };

  const handleJoinClick = (e: React.MouseEvent) => {
    e.stopPropagation();

    if (!isLoggedIn) {
      toast.error("로그인이 필요합니다.");
      if (onLoginRequired) {
        onLoginRequired();
      }
      return;
    }

    if (isFull) {
      toast.warning("모집이 완료된 그룹입니다.");
      return;
    }

    if (isInProgress) {
      toast.warning("이미 진행 중인 그룹입니다.");
      return;
    }

    const actualId = group.id || (group as any).groupId;
    onJoinRequest(actualId.toString());
  };

  return (
    <Card
      data-card
      className="p-6 hover:shadow-xl hover:-translate-y-1 transition-all duration-300 cursor-pointer flex flex-col group"
      onClick={handleCardClick}
    >
      <div className="flex items-start justify-between gap-3 mb-4">
        <div className="flex-1 min-w-0">
          <h3 className="font-bold text-lg mb-2 group-hover:text-blue-600 transition-colors">{group.title}</h3>
          <p className="text-sm text-gray-600 line-clamp-2 mb-3">{group.description}</p>
        </div>
        <div className="flex-shrink-0">
          {getStatusBadge()}
        </div>
      </div>

      <div className="flex flex-wrap gap-2 mb-4">
        {(group.categories || []).map((category) => (
          <Badge key={category} variant="outline" className="text-xs whitespace-nowrap">
            {category}
          </Badge>
        ))}
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t mt-auto">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-gray-600">
          <div className="flex items-center gap-1 whitespace-nowrap">
            <User className="size-4 flex-shrink-0" />
            <span className="truncate max-w-[120px]">{group.createdBy}</span>
          </div>
          <div className="flex items-center gap-1 whitespace-nowrap">
            <Users className="size-4 flex-shrink-0" />
            <span>
              {group.currentMembers}/{group.maxMembers}명
            </span>
          </div>
        </div>

        <Button
          size="sm"
          disabled={isFull || isInProgress}
          onClick={handleJoinClick}
          className="gap-2 whitespace-nowrap flex-shrink-0 w-full sm:w-auto hover:scale-105 active:scale-95 transition-transform"
        >
          <UserPlus className="size-4" />
          {isFull ? "모집 완료" : isInProgress ? "진행 중" : "참여 신청"}
        </Button>
      </div>
    </Card>
  );
});