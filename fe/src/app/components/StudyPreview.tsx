import { useState, useEffect } from "react";
import { useAuth } from "@/app/contexts/AuthContext";
import { Button } from "@/app/components/ui/button";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { useNavigation } from "@/app/contexts/NavigationContext";
import { GroupCard } from "@/app/components/GroupCard";
import { useGroups } from "@/app/contexts/GroupContext";
import { LoginDialog } from "@/app/components/LoginDialog";

import { groupService } from "@/services/groupService";

export function StudyPreview() {
  const { isLoggedIn } = useAuth();
  const { navigateTo } = useNavigation();
  const { groups, refreshGroups } = useGroups();
  const [isLoginDialogOpen, setIsLoginDialogOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(0);

  // 컴포넌트 마운트 시 그룹 목록 새로고침
  useEffect(() => {
    refreshGroups();
  }, [refreshGroups]);

  const ITEMS_PER_PAGE = 6;

  const recruitingGroups = groups.filter(g => g.status === "recruiting");
  const otherGroups = groups.filter(g => g.status !== "recruiting");
  const allGroups = [...recruitingGroups, ...otherGroups];

  const totalPages = Math.ceil(allGroups.length / ITEMS_PER_PAGE);
  const startIndex = currentPage * ITEMS_PER_PAGE;
  const displayGroups = allGroups.slice(startIndex, startIndex + ITEMS_PER_PAGE);

  const handlePrevPage = () => {
    setCurrentPage(prev => Math.max(0, prev - 1));
  };

  const handleNextPage = () => {
    setCurrentPage(prev => Math.min(totalPages - 1, prev + 1));
  };

  const handleJoinRequest = async (groupId: string, groupTitle: string) => {
      if (!isLoggedIn) {
        setIsLoginDialogOpen(true);
        return;
      }
  
      try {
        await groupService.joinGroup(groupId);
  
        // 성공 시 참여 중인 그룹 목록 업데이트
        const updatedMyGroups = await groupService.getUserGroups();
        setJoinedGroupIds(new Set(updatedMyGroups.map(g => g.id)));
  
        alert(`'${groupTitle}' 그룹에 참여 신청했습니다. 그룹장의 승인을 기다려주세요.`);
      } catch (error: any) {
        console.error("Failed to join group:", error);
        alert(error.message || "그룹 참여 중 오류가 발생했습니다.");
      }
    };

  const handleSignupClick = () => {
    setIsLoginDialogOpen(false);
    navigateTo("signup");
  };

  const [joinedGroupIds, setJoinedGroupIds] = useState<Set<string>>(new Set());

  return (
    <>
      <section className="py-20 bg-gray-50/50">
        {/* [변경 포인트] max-w-6xl 적용 */}
        <div className="max-w-6xl mx-auto px-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 mb-12">
            <div>
              <h2 className="text-3xl font-black text-gray-900 mb-3 tracking-tight">스터디 찾기</h2>
              <p className="text-gray-500 text-lg font-medium">
                실전과 똑같은 긴장감, 다양한 직무의 스터디 그룹을 만나보세요.
              </p>
            </div>

            <Button
              className="gap-2 font-bold px-6 h-12 rounded-full"
              onClick={() => navigateTo("lobby")}
            >
              전체 스터디 보기
              <ArrowRight className="size-4" />
            </Button>
          </div>

          {displayGroups.length === 0 ? (
            <div className="text-center py-24 bg-white rounded-[32px] border border-gray-100 shadow-sm">
              <p className="text-gray-400 text-lg mb-6 font-medium">
                아직 생성된 스터디 그룹이 없습니다.
              </p>
              <Button
                variant="outline"
                className="font-bold border-gray-200"
                onClick={() => {
                  if (!isLoggedIn) {
                    setIsLoginDialogOpen(true);
                    return;
                  }
                  navigateTo("lobby");
                }}
              >
                첫 번째 스터디 만들기
              </Button>
            </div>
          ) : (
            <>
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
                {displayGroups.map((group) => (
                  <GroupCard
                    key={group.id}
                    group={group}
                    onJoinRequest={handleJoinRequest}
                    isLoggedIn={isLoggedIn}
                    onLoginRequired={() => setIsLoginDialogOpen(true)}
                  />
                ))}
              </div>

              {totalPages > 1 && (
                <div className="flex items-center justify-center gap-6 mt-12 border-t pt-8 border-gray-100">
                  <Button
                    variant="ghost"
                    onClick={handlePrevPage}
                    disabled={currentPage === 0}
                    className="gap-2 font-bold text-gray-500 hover:text-gray-900 transition-colors"
                  >
                    <ChevronLeft className="size-5" />
                    이전
                  </Button>

                  <div className="flex gap-2">
                    {Array.from({ length: totalPages }).map((_, i) => (
                      <div
                        key={i}
                        className={`h-2 rounded-full transition-all ${i === currentPage ? "w-8 bg-blue-600" : "w-2 bg-gray-200"}`}
                      />
                    ))}
                  </div>

                  <Button
                    variant="ghost"
                    onClick={handleNextPage}
                    disabled={currentPage === totalPages - 1}
                    className="gap-2 font-bold text-gray-500 hover:text-gray-900 transition-colors"
                  >
                    다음
                    <ChevronRight className="size-5" />
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </section>

      <LoginDialog
        open={isLoginDialogOpen}
        onOpenChange={setIsLoginDialogOpen}
      />
    </>
  );
}