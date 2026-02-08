import { useState, useEffect, useMemo } from "react";
import { useAuth } from "@/app/contexts/AuthContext";
import { Button } from "@/app/components/ui/button";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { useNavigation } from "@/app/contexts/NavigationContext";
import { GroupCard } from "@/app/components/GroupCard";
import { LoginDialog } from "@/app/components/LoginDialog";
import { groupService } from "@/services/groupService";
import { Group } from "@/types/api";

export function StudyPreview() {
  const { isLoggedIn, user } = useAuth();
  const { navigateTo } = useNavigation();
  const [isLoginDialogOpen, setIsLoginDialogOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(0);
  
  // 6개 미리보기 전용 데이터를 담는 상태
  const [previewGroups, setPreviewGroups] = useState<Group[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // 가입 완료된 그룹 ID들 (필터링에서 제외용)
  const [approvedGroupIds, setApprovedGroupIds] = useState<Set<string>>(new Set());
  // 참여 신청한 그룹 ID들 (버튼 "보류 중" 표시용)
  const [pendingGroupIds, setPendingGroupIds] = useState<Set<string>>(new Set());

  // 1. 초기 데이터 로드 (6개 미리보기 + 내 참여 정보)
  useEffect(() => {
    const initPreview = async () => {
      setIsLoading(true);
      try {
        // [핵심] 6개만 가져오는 전용 API 호출
        const data = await groupService.getGroupPreview();
        setPreviewGroups(data || []);

        // 로그인 상태라면 내가 가입한 그룹 정보와 참여 신청 대기 중인 그룹 정보 가져옴
        if (isLoggedIn) {
          const [myGroups, joinRequests] = await Promise.all([
            groupService.getUserGroups(),
            groupService.getMyJoinRequests()
          ]);
          setApprovedGroupIds(new Set(myGroups.map(g => String(g.id))));
          // PENDING 상태인 그룹만 pendingGroupIds에 추가
          const pendingIds = joinRequests
            .filter(req => req.joinStatus === 'PENDING')
            .map(req => String(req.groupId));
          setPendingGroupIds(new Set(pendingIds));
        }
      } catch (error) {
        console.error("StudyPreview initialization failed:", error);
      } finally {
        setIsLoading(false);
      }
    };
    initPreview();
  }, [isLoggedIn]);

  // 2. 커스텀 SSE 이벤트 리스너: 그룹 참여 상태 실시간 반영
  useEffect(() => {
    if (!isLoggedIn) return;

    const handleCustomEvent = (e: Event) => {
      const customEvent = e as CustomEvent<{ type: string; data: any }>;
      const { type, data } = customEvent.detail;

      try {
        // 그룹 참여 승인 이벤트
        if (type === "group-join-approved") {
          const groupId = String(data.groupId);
          setPendingGroupIds(prev => {
            const newSet = new Set(prev);
            newSet.delete(groupId);
            return newSet;
          });
          setApprovedGroupIds(prev => new Set(prev).add(groupId));
        }

        // 그룹 참여 거절 이벤트
        if (type === "group-join-rejected") {
          const groupId = String(data.groupId);
          setPendingGroupIds(prev => {
            const newSet = new Set(prev);
            newSet.delete(groupId);
            return newSet;
          });
        }
      } catch (error) {
        console.error("[StudyPreview] Custom event handling failed:", error);
      }
    };

    window.addEventListener('sse-custom-event', handleCustomEvent);

    return () => {
      window.removeEventListener('sse-custom-event', handleCustomEvent);
    };
  }, [isLoggedIn]);

  const ITEMS_PER_PAGE = 6;

  // 2. 필터링 로직: 가입 완료된 그룹은 제외, 참여 신청한 그룹은 표시
  const filteredDisplayList = useMemo(() => {
    return previewGroups.filter(g => {
      // 내가 방장인 그룹 제외
      if (isLoggedIn && user && g.createdBy === user.nickname) return false;
      // 가입 완료된 그룹 제외
      if (approvedGroupIds.has(String(g.id))) return false;
      // 참여 신청한 그룹은 표시 (버튼만 "보류 중"으로 변경)
      return true;
    });
  }, [previewGroups, approvedGroupIds, isLoggedIn, user]);

  const totalPages = Math.ceil(filteredDisplayList.length / ITEMS_PER_PAGE);
  const displayGroups = filteredDisplayList.slice(
    currentPage * ITEMS_PER_PAGE, 
    (currentPage + 1) * ITEMS_PER_PAGE
  );

  const handlePrevPage = () => setCurrentPage(prev => Math.max(0, prev - 1));
  const handleNextPage = () => setCurrentPage(prev => Math.min(totalPages - 1, prev + 1));

  // 3. 가입 신청 핸들러 (LobbyPage 로직과 완전히 동일하게 수정)
  // async 키워드가 반드시 있어야 하며, await groupService.joinGroup(groupId)를 호출해야 합니다.
  const handleJoinRequest = async (groupId: string, groupTitle: string) => {
    if (!isLoggedIn) {
      setIsLoginDialogOpen(true);
      return;
    }

    try {
      // [핵심] 실제 API 호출 - 여기서 groupId가 정확히 넘어가야 400 에러가 안 납니다.
      await groupService.joinGroup(groupId);
      
      // 성공 시 참여 신청 상태 업데이트 (버튼만 "보류 중"으로 변경)
      setPendingGroupIds(prev => new Set(prev).add(String(groupId)));
      
      alert(`'${groupTitle}' 그룹에 참여 신청했습니다. 그룹장의 승인을 기다려주세요.`);
    } catch (error: any) {
      console.error("Failed to join group from preview:", error);
      alert(error.message || "그룹 참여 중 오류가 발생했습니다.");
    }
  };

  // 4. 회원가입 버튼 클릭 처리 (빨간 줄 해결용)
  const handleSignupClick = () => {
    setIsLoginDialogOpen(false);
    navigateTo("signup");
  };

  return (
    <>
      <section className="py-20 bg-white">
        <div className="max-w-6xl mx-auto px-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 mb-12">
            <div>
              <h2 className="text-3xl font-black text-gray-900 mb-3 tracking-tight">스터디 찾기</h2>
              <p className="text-gray-500 text-lg font-medium">
                실전과 똑같은 긴장감! 나에게 딱 맞는 스터디 그룹을 만나보세요.
              </p>
            </div>

            <Button
              className="gap-2 font-bold px-9 h-12 rounded-full min-w-[160px] cursor-pointer"
              onClick={() => navigateTo("lobby")}
            >
              전체 스터디 보기
              <ArrowRight className="size-4" />
            </Button>
          </div>

          {isLoading ? (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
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
                    onJoinRequest={handleJoinRequest} // 위에서 만든 async 함수 전달
                    isLoggedIn={isLoggedIn}
                    onLoginRequired={() => setIsLoginDialogOpen(true)}
                    isPending={pendingGroupIds.has(String(group.id))}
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
        onSignupClick={handleSignupClick} // 핸들러 전달
      />
    </>
  );
}
