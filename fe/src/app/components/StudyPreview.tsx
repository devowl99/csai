import { useState, useEffect, useMemo } from "react";
import { useAuth } from "@/app/contexts/AuthContext";
import { Button } from "@/app/components/ui/button";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { useNavigation } from "@/app/contexts/NavigationContext";
import { GroupCard } from "@/app/components/GroupCard";
import { useGroups } from "@/app/contexts/GroupContext";
import { LoginDialog } from "@/app/components/LoginDialog";
import { groupService } from "@/services/groupService";
import { Group } from "@/types/api";

import { groupService } from "@/services/groupService";

export function StudyPreview() {
  const { isLoggedIn, user } = useAuth();
  const { navigateTo } = useNavigation();
  const [isLoginDialogOpen, setIsLoginDialogOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(0);
  
  // 6개 전용 API로 받아온 데이터를 저장할 상태
  const [previewGroups, setPreviewGroups] = useState<Group[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // 신청 완료된 그룹 ID들을 관리 (홈 리스트에서 즉시 제외하기 위함)
  const [joinedGroupIds, setJoinedGroupIds] = useState<Set<string>>(new Set());

  // 1. 컴포넌트 마운트 시 6개 미리보기 전용 API 호출
  useEffect(() => {
    const loadPreview = async () => {
      setIsLoading(true);
      try {
        const data = await groupService.getGroupPreview();
        setPreviewGroups(data || []);
      } catch (error) {
        console.error("Failed to load study preview:", error);
      } finally {
        setIsLoading(false);
      }
    };
    loadPreview();
  }, []);

  // 2. 로그인 상태라면 현재 사용자가 이미 가입한 그룹 정보 로드 (필터링용)
  useEffect(() => {
    if (isLoggedIn) {
      groupService.getUserGroups().then(myGroups => {
        setJoinedGroupIds(new Set(myGroups.map(g => String(g.id))));
      });
    }
  }, [isLoggedIn]);

  const ITEMS_PER_PAGE = 6;

  // 3. 필터링 로직: 내가 방장이거나 이미 가입/신청한 그룹 제외
  const filteredDisplayList = useMemo(() => {
    return previewGroups.filter(g => {
      // 내가 방장인 그룹 제외
      if (isLoggedIn && user && g.createdBy === user.nickname) return false;
      // 이미 가입했거나 방금 신청한 그룹 제외
      if (joinedGroupIds.has(String(g.id))) return false;
      return true;
    });
  }, [previewGroups, joinedGroupIds, isLoggedIn, user]);

  const totalPages = Math.ceil(filteredDisplayList.length / ITEMS_PER_PAGE);
  const startIndex = currentPage * ITEMS_PER_PAGE;
  const displayGroups = filteredDisplayList.slice(startIndex, startIndex + ITEMS_PER_PAGE);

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

          {isLoading ? (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
              {/* 스켈레톤 로더나 로딩 스피너 위치 */}
              {[...Array(3)].map((_, i) => (
                <div key={i} className="h-64 bg-gray-200 animate-pulse rounded-[32px]" />
              ))}
            </div>
          ) : displayGroups.length === 0 ? (
            <div className="text-center py-24 bg-white rounded-[32px] border border-gray-100 shadow-sm">
              <p className="text-gray-400 text-lg mb-6 font-medium">
                참여 가능한 새로운 스터디 그룹이 없습니다.
              </p>
              <Button
                variant="outline"
                className="font-bold border-gray-200"
                onClick={() => navigateTo("lobby")}
              >
                더 많은 스터디 탐색하기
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
        onSignupClick={handleSignupClick}
      />
    </>
  );
}