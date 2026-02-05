import { memo } from "react";
import { toast } from "sonner";
import { Card } from "@/app/components/ui/card";
import { Badge } from "@/app/components/ui/badge";
import { Button } from "@/app/components/ui/button";
import { Users, User, UserPlus } from "lucide-react";
import { useNavigation } from "@/app/contexts/NavigationContext";

import { cn } from "@/lib/utils";
import { Group } from "@/types/api";

interface GroupCardProps {
  group: Group;
  onJoinRequest: (groupId: string, groupTitle: string) => void;
  isLoggedIn: boolean;
  onLoginRequired?: () => void;
}

export const GroupCard = memo(function GroupCard({ group, onJoinRequest, isLoggedIn, onLoginRequired }: GroupCardProps) {

  const getStatusBadge = () => {
    switch (group.status) {
      case "recruiting":
        return <Badge className="bg-green-500">모집 중</Badge>;
      case "full":
        return <Badge variant="secondary">모집 완료</Badge>;
      case "in-progress":
        return <Badge className="bg-blue-500">진행 중</Badge>;
      default:
        // 세션 진행 중이면 추가 배지 표시 (status와 별개로 처리 가능하지만 여기서는 상태 뱃지로 통합)
        if (group.hasActiveSession) {
          return <Badge className="bg-green-500 animate-pulse">Live 세션</Badge>;
        }
        return null;
    }
  };

  const isFull = group.currentMembers >= group.maxMembers;
  const isInProgress = group.status === "in-progress" || !!group.hasActiveSession;

  
  const handleJoinClick = (e: React.MouseEvent) => {
    e.stopPropagation();

    // 로그인 체크
    if (!isLoggedIn) {
      toast.error("로그인이 필요합니다.");
      if (onLoginRequired) {
        onLoginRequired();
      }
      return;
    }

    // 모집 완료 체크
    if (isFull) {
      toast.warning("모집이 완료된 그룹입니다.");
      return;
    }

    // 진행 중 체크
    if (isInProgress) {
      toast.warning("이미 진행 중인 그룹입니다.");
      return;
    }

    onJoinRequest(group.id, group.title);
  };

  return (
    <Card
      data-card
      className="p-6 hover:shadow-xl transition-all duration-300 flex flex-col group"
    >
      <div className="flex items-start justify-between gap-3 mb-4">
        <div className="flex-1 min-w-0">
          {/* [수정] hover 시 텍스트 색상 변경 효과 제거(선택 사항이나 클릭 불가임을 명시하기 위함) */}
          <h3 className="font-bold text-lg mb-2 transition-colors">{group.title}</h3>
          <p className="text-sm text-gray-600 line-clamp-2 mb-3">{group.description}</p>
        </div>
        <div className="flex-shrink-0">
          {getStatusBadge()}
        </div>
      </div>

      {/* 카테고리 */}
      <div className="flex flex-wrap gap-2 mb-4">
        {(group.categories || []).map((category) => (
          <Badge key={category} variant="outline" className="text-xs whitespace-nowrap">
            {category}
          </Badge>
        ))}
      </div>

      {/* 하단 정보 */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t mt-auto">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-gray-600">
          {/* 그룹장 표시부 */}
          <div className="flex items-center gap-1.5 whitespace-nowrap">
            <User className="size-4 text-gray-400 flex-shrink-0" />
            <span className="truncate max-w-[100px] font-medium">{group.createdBy}</span>
          </div>
          
          {/* [UI 버그 수정] 참여자 인원수 표시부 */}
          <div className="flex items-center gap-1.5 whitespace-nowrap">
            <Users className="size-4 text-blue-500 flex-shrink-0" />
            <span className="font-semibold text-gray-700">
              {group.currentMembers}
              <span className="text-gray-400 font-normal mx-0.5">/</span>
              {group.maxMembers}명
            </span>
          </div>
        </div>

        <Button
          size="sm"
          disabled={isFull || isInProgress}
          onClick={handleJoinClick}
          className={cn(
            "gap-2 whitespace-nowrap flex-shrink-0 w-full sm:w-auto transition-all",
            // 활성화 상태일 때만 손가락 모양 커서와 호버 효과 적용
            isFull || isInProgress ? "cursor-not-allowed opacity-50" : "cursor-pointer hover:scale-105 active:scale-95"
          )}
        >
          <UserPlus className="size-4" />
          {isFull ? "모집 완료" : isInProgress ? "진행 중" : "참여 신청"}
        </Button>
      </div>
    </Card>
  );
});