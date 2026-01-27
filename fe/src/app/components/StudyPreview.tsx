import { Button } from "@/app/components/ui/button";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { useNavigation } from "@/app/contexts/NavigationContext";
import { GroupCard } from "@/app/components/GroupCard";
import { useGroups } from "@/app/contexts/GroupContext";
import { useState } from "react";
import { LoginDialog } from "@/app/components/LoginDialog";

export function StudyPreview({ isLoggedIn, setIsLoggedIn }: { 
  isLoggedIn: boolean; 
  setIsLoggedIn: (value: boolean) => void;
}) {
  const { navigateTo } = useNavigation();
  const { groups } = useGroups();
  const [isLoginDialogOpen, setIsLoginDialogOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(0);

  const ITEMS_PER_PAGE = 6;

  // 최신 스터디 보여주기 (모집 중인 것 우선)
  const recruitingGroups = groups.filter(g => g.status === "recruiting");
  const otherGroups = groups.filter(g => g.status !== "recruiting");
  const allGroups = [...recruitingGroups, ...otherGroups];
  
  // 페이지네이션 계산
  const totalPages = Math.ceil(allGroups.length / ITEMS_PER_PAGE);
  const startIndex = currentPage * ITEMS_PER_PAGE;
  const displayGroups = allGroups.slice(startIndex, startIndex + ITEMS_PER_PAGE);

  const handlePrevPage = () => {
    setCurrentPage(prev => Math.max(0, prev - 1));
  };

  const handleNextPage = () => {
    setCurrentPage(prev => Math.min(totalPages - 1, prev + 1));
  };

  const handleJoinRequest = (groupId: string) => {
    if (!isLoggedIn) {
      alert("로그인이 필요합니다.");
      setIsLoginDialogOpen(true);
      return;
    }
    alert(`그룹 ${groupId}에 참여 신청했습니다. 그룹장의 승인을 기다려주세요.`);
  };

  const handleLogin = () => {
    setIsLoggedIn(true);
    setIsLoginDialogOpen(false);
  };

  const handleSignupClick = () => {
    setIsLoginDialogOpen(false);
    navigateTo("signup");
  };

  return (
    <>
      <section className="py-12 bg-gray-50">
        <div className="container mx-auto px-4">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h2 className="text-2xl font-bold text-gray-900 mb-2">스터디 찾기</h2>
              <p className="text-gray-600">
                다양한 IT 직무의 면접 스터디 그룹에 참여하세요
              </p>
            </div>
            
            <Button 
              className="gap-2"
              onClick={() => navigateTo("lobby")}
            >
              스터디 찾으러 가기
              <ArrowRight className="size-4" />
            </Button>
          </div>

          {displayGroups.length === 0 ? (
            <div className="text-center py-16 bg-white rounded-lg border-2 border-dashed border-gray-300">
              <p className="text-gray-500 text-lg mb-4">
                아직 생성된 스터디 그룹이 없습니다.
              </p>
              <Button 
                onClick={() => {
                  if (!isLoggedIn) {
                    alert("로그인이 필요합니다.");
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
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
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

              {/* 페이지네이션 */}
              {totalPages > 1 && (
                <div className="flex items-center justify-end gap-3 mt-6">
                  <span className="text-sm text-gray-600">
                    {currentPage + 1} / {totalPages}
                  </span>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handlePrevPage}
                      disabled={currentPage === 0}
                      className="gap-1"
                    >
                      <ChevronLeft className="size-4" />
                      이전
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleNextPage}
                      disabled={currentPage === totalPages - 1}
                      className="gap-1"
                    >
                      다음
                      <ChevronRight className="size-4" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </section>

      <LoginDialog
        open={isLoginDialogOpen}
        onOpenChange={setIsLoginDialogOpen}
        onLogin={handleLogin}
        onSignupClick={handleSignupClick}
      />
    </>
  );
}