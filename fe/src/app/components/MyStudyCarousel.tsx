import { useState, useEffect } from "react";
import { ChevronLeft, ChevronRight, Plus, Users, User, ArrowRight } from "lucide-react";
import { Button } from "@/app/components/ui/button";
import { Card } from "@/app/components/ui/card";
import { Badge } from "@/app/components/ui/badge";
import { useNavigation } from "@/app/contexts/NavigationContext";
import { groupService } from "@/services/groupService";
import { Group } from "@/types/api";
import { CreateGroupDialog } from "./CreateGroupDialog";

export function MyStudyCarousel() {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [myGroups, setMyGroups] = useState<Group[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const { navigateTo, setSelectedGroupId } = useNavigation();

  // 내가 참여한 그룹 데이터 로드 (운영중인 스터디만)
  useEffect(() => {
    const loadMyGroups = async () => {
      setIsLoading(true);
      try {
        const groups = await groupService.getUserGroups();
        // 종료된 스터디 제외: deletedAt이 null인 것만 표시
        const activeGroups = groups.filter(group => {
          const isDeleted = group.deletedAt !== null && group.deletedAt !== undefined && group.deletedAt !== '';
          return !isDeleted;
        });
        setMyGroups(activeGroups);
      } catch (error) {
        console.error("Failed to load my groups:", error);
        setMyGroups([]);
      } finally {
        setIsLoading(false);
      }
    };

    loadMyGroups();
  }, []);

  const handlePrev = () => {
    setCurrentIndex((prev) => Math.max(0, prev - 1));
  };

  const handleNext = () => {
    const maxIndex = Math.ceil(myGroups.length / 3);
    setCurrentIndex((prev) => Math.min(maxIndex, prev + 1));
  };

  const handleGoToGroup = (groupId: string) => {
    // 세션이 활성화되어 있으면 바로 room으로, 아니면 prep으로
    setSelectedGroupId(groupId);
  };

  const handleCreateStudy = () => {
    setIsCreateDialogOpen(true);
  };

  const visibleSlots = [];
  const startIdx = currentIndex * 3;

  for (let i = 0; i < 3; i++) {
    const group = myGroups[startIdx + i];
    visibleSlots.push(group || null);
  }

  const hasNext = startIdx + 3 < myGroups.length;
  const hasPrev = currentIndex > 0;

  // 로딩 중일 때 표시
  if (isLoading) {
    return (
      <section className="py-12 bg-white">
        <div className="max-w-6xl mx-auto px-6">
          <h2 className="text-3xl font-black text-gray-900 tracking-tight mb-8">내 스터디</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-[300px] bg-gray-100 animate-pulse rounded-2xl"></div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="py-12 bg-white">
      {/* [변경 포인트] max-w-6xl 적용 */}
      <div className="max-w-6xl mx-auto px-6">
        <div className="flex items-center justify-between mb-8">
          <h2 className="text-3xl font-black text-gray-900 tracking-tight">내 스터디</h2>

          <div className="flex items-center gap-2">
            <button
              onClick={handlePrev}
              disabled={!hasPrev}
              className="p-2 rounded-full border border-gray-200 hover:bg-gray-50 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
              aria-label="이전"
            >
              <ChevronLeft className="size-5 text-gray-600" />
            </button>
            <button
              onClick={handleNext}
              disabled={!hasNext}
              className="p-2 rounded-full border border-gray-200 hover:bg-gray-50 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
              aria-label="다음"
            >
              <ChevronRight className="size-5 text-gray-600" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {visibleSlots.map((group, index) => (
            <div key={group?.id || `empty-${index}`} className="h-full">
              {group ? (
                <Card className="p-6 hover:shadow-xl transition-all duration-300 flex flex-col group h-full">
                  <div className="flex items-start justify-between gap-3 mb-4">
                    <div className="flex-1 min-w-0">
                      <h3 className="font-bold text-lg mb-2 transition-colors">{group.title}</h3>
                      <p className="text-sm text-gray-600 line-clamp-2 mb-3">{group.description}</p>
                    </div>
                    <div className="flex-shrink-0 flex flex-col gap-2">
                      {group.isLeader && (
                        <Badge className="bg-yellow-400 text-yellow-900 font-bold border-none px-2 rounded-md">그룹장</Badge>
                      )}
                      {group.hasActiveSession && (
                        <Badge className="bg-red-500 text-white font-bold border-none px-2 rounded-md animate-pulse">Live</Badge>
                      )}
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
                      {/* 참여자 인원수 표시부 */}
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
                      onClick={() => handleGoToGroup(group.id)}
                      className="gap-2 whitespace-nowrap flex-shrink-0 w-full sm:w-auto transition-all cursor-pointer hover:scale-105 active:scale-95"
                    >
                      <ArrowRight className="size-4" />
                      바로가기
                    </Button>
                  </div>
                </Card>
              ) : (
                <Card
                  className="p-6 h-full min-h-[250px] flex items-center justify-center cursor-pointer hover:shadow-xl transition-all border-2 border-dashed border-gray-200 bg-gray-50/50 group"
                  onClick={handleCreateStudy}
                >
                  <div className="flex flex-col items-center justify-center text-gray-400 group-hover:text-blue-500 transition-colors">
                    <div className="size-16 rounded-full border-2 border-dashed border-current flex items-center justify-center mb-4 group-hover:border-solid">
                      <Plus className="size-8" />
                    </div>
                    <p className="text-sm font-bold tracking-tight">새 스터디 만들기</p>
                  </div>
                </Card>
              )}
            </div>
          ))}
        </div>
      </div>
      <CreateGroupDialog
        open={isCreateDialogOpen}
        onOpenChange={setIsCreateDialogOpen}
      />
    </section>
  );
}
