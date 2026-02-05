import { useState, useEffect } from "react";
import { ChevronLeft, ChevronRight, Plus, Users, Video } from "lucide-react";
import { Button } from "@/app/components/ui/button";
import { Card } from "@/app/components/ui/card";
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

  // 내가 참여한 그룹 데이터 로드
  useEffect(() => {
    const loadMyGroups = async () => {
      setIsLoading(true);
      try {
        const groups = await groupService.getUserGroups();
        setMyGroups(groups);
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
          <h2 className="text-2xl font-black text-gray-900 tracking-tight mb-8">내 스터디</h2>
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
          <h2 className="text-2xl font-black text-gray-900 tracking-tight">내 스터디</h2>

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
                <Card className="p-7 hover:shadow-xl transition-all duration-300 h-full flex flex-col border-gray-100">
                  <div className="flex-1">
                    <div className="mb-5">
                      <div className="flex flex-wrap gap-2 mb-4">
                        {group.categories.slice(0, 2).map((category, idx) => (
                          <span
                            key={idx}
                            className="inline-block px-3 py-1 bg-blue-50 text-blue-600 rounded-full text-xs font-bold"
                          >
                            {category}
                          </span>
                        ))}
                      </div>
                      <h3 className="font-black text-xl text-gray-900 mb-3 leading-snug">
                        {group.title}
                      </h3>
                    </div>

                    <div className="space-y-2 mb-6">
                      <div className="flex items-center gap-2 text-sm text-gray-600 font-medium">
                        <Users className="size-4 text-gray-400" />
                        <span>{group.currentMembers}/{group.maxMembers}명 참여 중</span>
                      </div>
                    </div>

                    {group.hasActiveSession ? (
                      <div className="bg-green-50 border border-green-100 rounded-xl p-4 mb-6">
                        <div className="flex items-center gap-2">
                          <div className="relative flex items-center">
                            <Video className="size-4 text-green-600" />
                            <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5">
                              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-green-500"></span>
                            </span>
                          </div>
                          <p className="text-sm text-green-700 font-bold">
                            화상 스터디 진행 중
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div className="bg-gray-50 border border-gray-100 rounded-xl p-4 mb-6">
                        <div className="flex items-center gap-2 text-gray-500">
                          <Video className="size-4" />
                          <p className="text-sm font-semibold">
                            세션 대기 중
                          </p>
                        </div>
                      </div>
                    )}
                  </div>

                  <Button
                    className="w-full mt-auto font-bold h-11"
                    onClick={() => handleGoToGroup(group.id)}
                  >
                    {"그룹 바로가기" /*group.hasActiveSession ? "세션 입장하기" : "세션 준비하기"*/}
                  </Button>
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
