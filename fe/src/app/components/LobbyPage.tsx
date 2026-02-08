import { useState, useMemo, useEffect } from "react";
import { Plus, Filter, ChevronLeft, ChevronRight } from "lucide-react";
import { GroupCardSkeletonGrid } from "@/app/components/ui/skeleton";
import { useAuth } from "@/app/contexts/AuthContext";
import { Header } from "@/app/components/Header";
import { Footer } from "@/app/components/Footer";
import { CreateGroupDialog } from "@/app/components/CreateGroupDialog";
import { GroupCard } from "@/app/components/GroupCard";
import { LoginDialog } from "@/app/components/LoginDialog";
import { useGroups } from "@/app/contexts/GroupContext";
import { useNavigation } from "@/app/contexts/NavigationContext";
import { Button } from "@/app/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/app/components/ui/select";
import { groupService } from "@/services/groupService";
import { jobService, Job } from "@/services/jobService";
import { Group } from "@/types/api";

export function LobbyPage() {
  const { isLoggedIn, user } = useAuth();
  const { groups, addGroup, isLoading } = useGroups();
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isLoginDialogOpen, setIsLoginDialogOpen] = useState(false);

  // 직무 데이터 및 카테고리 상태
  const [jobs, setJobs] = useState<Job[]>([]);
  const [jobsLoading, setJobsLoading] = useState(false);
  const [majorCategory, setMajorCategory] = useState<string>("");
  const [middleCategory, setMiddleCategory] = useState<string>("");
  const [minorCategory, setMinorCategory] = useState<string>("");
  const [detailCategory, setDetailCategory] = useState<string>("");

  // 페이지네이션 상태
  const [currentPage, setCurrentPage] = useState(0);
  const ITEMS_PER_PAGE = 6;

  const { navigateTo } = useNavigation();

  // 가입 완료된 그룹 ID들 (필터링에서 제외용)
  const [approvedGroupIds, setApprovedGroupIds] = useState<Set<string>>(new Set());
  // 참여 신청한 그룹 ID들 (버튼 "보류 중" 표시용)
  const [pendingGroupIds, setPendingGroupIds] = useState<Set<string>>(new Set());

  // 1. 초기 데이터 로드 (직무 정보 및 내 그룹 정보)
  useEffect(() => {
    const initLobby = async () => {
      setJobsLoading(true);
      try {
        const jobsData = await jobService.getJobs();
        setJobs(jobsData || []);

        if (isLoggedIn) {
          const [myGroups, joinRequests] = await Promise.all([
            groupService.getUserGroups(),
            groupService.getMyJoinRequests()
          ]);
          // ID 타입을 String으로 통일하여 비교 정확도 향상
          const idSet = new Set(myGroups.map(g => String(g.id)));
          setApprovedGroupIds(idSet);
          // PENDING 상태인 그룹만 pendingGroupIds에 추가
          const pendingIds = joinRequests
            .filter(req => req.joinStatus === 'PENDING')
            .map(req => String(req.groupId));
          setPendingGroupIds(new Set(pendingIds));
        }
      } catch (error) {
        console.error("Lobby initialization failed:", error);
      } finally {
        setJobsLoading(false);
      }
    };
    initLobby();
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
        console.error("[LobbyPage] Custom event handling failed:", error);
      }
    };

    window.addEventListener('sse-custom-event', handleCustomEvent);

    return () => {
      window.removeEventListener('sse-custom-event', handleCustomEvent);
    };
  }, [isLoggedIn]);

  // 필터 변경 시 페이지를 첫 페이지로 리셋
  useEffect(() => {
    setCurrentPage(0);
  }, [majorCategory, middleCategory, minorCategory, detailCategory]);

  // Jobs 계층 구조 Helper Functions
  const getMajorCategories = () => Array.from(new Set(jobs.map((j) => j.highLevel)));
  const getMiddleCategories = () => Array.from(new Set(jobs.filter(j => j.highLevel === majorCategory).map(j => j.midLevel)));
  const getMinorCategories = () => Array.from(new Set(jobs.filter(j => j.highLevel === majorCategory && j.midLevel === middleCategory).map(j => j.lowLevel)));
  const getDetailCategories = () => Array.from(new Set(jobs.filter(j => j.highLevel === majorCategory && j.midLevel === middleCategory && j.lowLevel === minorCategory).map(j => j.name)));

  const handleCreateGroup = (newGroup: {
    title: string;
    description: string;
    categories: string[];
    maxMembers: number;
  }) => {
    const group: Group = {
      id: Date.now().toString(),
      ...newGroup,
      currentMembers: 1,
      createdBy: user?.nickname || "나",
      createdAt: new Date().toISOString(),
      status: "recruiting"
    };
    addGroup(group);
    alert("그룹이 생성되었습니다!");
  };

  const handleJoinRequest = async (groupId: string, groupTitle: string) => {
    if (!isLoggedIn) {
      setIsLoginDialogOpen(true);
      return;
    }

    try {
      await groupService.joinGroup(groupId);
      setPendingGroupIds(prev => new Set(prev).add(String(groupId)));
      alert(`'${groupTitle}' 그룹에 참여 신청했습니다. 그룹장의 승인을 기다려주세요.`);
    } catch (error: any) {
      alert(error.message || "그룹 참여 중 오류가 발생했습니다.");
    }
  };

  // 2. 전체 필터링 로직 (직무 계층 구조 반영, 가입 완료된 그룹은 제외, 참여 신청한 그룹은 표시)
  const filteredGroups = useMemo(() => {
    return groups.filter((group) => {
      // 기본 제외: 모집 완료, 내가 방장
      // if (group.status === "full") return false;
      if (isLoggedIn && user && group.createdBy === user.nickname) return false;
      // 가입 완료된 그룹 제외
      if (approvedGroupIds.has(String(group.id))) return false;
      // 참여 신청한 그룹은 표시 (버튼만 "보류 중"으로 변경)

      // 카테고리 필터링: 선택 안 했거나 '전체'면 통과
      if (!majorCategory || majorCategory === "all") return true;

      return (group.categories || []).some((groupCategory) => {
        // 그룹의 카테고리(세분류 명칭)가 현재 필터 계층 구조에 속하는지 확인
        const jobInfo = jobs.find(j => j.name === groupCategory);
        if (!jobInfo) return false;

        const matchMajor = jobInfo.highLevel === majorCategory;
        const matchMiddle = !middleCategory || middleCategory === "all" || jobInfo.midLevel === middleCategory;
        const matchMinor = !minorCategory || minorCategory === "all" || jobInfo.lowLevel === minorCategory;
        const matchDetail = !detailCategory || detailCategory === "all" || jobInfo.name === detailCategory;

        return matchMajor && matchMiddle && matchMinor && matchDetail;
      });
    });
  }, [groups, majorCategory, middleCategory, minorCategory, detailCategory, isLoggedIn, user, approvedGroupIds, jobs]);

  // 3. 페이지네이션 슬라이싱 로직
  const totalPages = Math.ceil(filteredGroups.length / ITEMS_PER_PAGE);
  const displayGroups = useMemo(() => {
    const start = currentPage * ITEMS_PER_PAGE;
    return filteredGroups.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredGroups, currentPage]);

  const handlePrevPage = () => setCurrentPage(prev => Math.max(0, prev - 1));
  const handleNextPage = () => setCurrentPage(prev => Math.min(totalPages - 1, prev + 1));

  // 표시할 페이지 번호 계산 (최대 9개, ... 표시 포함)
  const getPageNumbers = (): (number | string)[] => {
    const pages: (number | string)[] = [];
    const maxButtons = 9; // 최대 표시할 버튼 수

    if (totalPages <= maxButtons) {
      // 페이지가 9개 이하면 모두 표시
      for (let i = 1; i <= totalPages; i++) {
        pages.push(i);
      }
    } else {
      // 페이지가 많을 때: 1 ... 4 5 6 ... 20 형식
      const current = currentPage + 1; // 0-indexed → 1-indexed

      // 항상 첫 페이지 표시
      pages.push(1);

      if (current > 4) {
        pages.push('...');
      }

      // 현재 페이지 주변 표시 (현재 ±2)
      const start = Math.max(2, current - 2);
      const end = Math.min(totalPages - 1, current + 2);

      for (let i = start; i <= end; i++) {
        pages.push(i);
      }

      if (current < totalPages - 3) {
        pages.push('...');
      }

      // 항상 마지막 페이지 표시
      if (totalPages > 1) {
        pages.push(totalPages);
      }
    }

    return pages;
  };

  return (
    <div className="min-h-screen bg-gray-50/50 flex flex-col">
      <Header />
      <div className="flex-1">
        <div className="bg-white border-b shadow-sm">
          <div className="max-w-6xl mx-auto px-6 py-10 md:py-14">
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 mb-10">
              <div>
                <h1 className="text-3xl md:text-4xl font-black text-gray-900 mb-3 tracking-tight">스터디 그룹</h1>
                <p className="text-gray-500 text-lg font-medium">원하는 직무의 스터디 그룹을 찾거나, 새로운 그룹을 만들어보세요.</p>
              </div>
              <Button
                size="lg"
                className="gap-2 px-8 h-14 rounded-2xl font-bold shadow-lg shadow-blue-100 hover:scale-105 transition-transform cursor-pointer"
                onClick={() => isLoggedIn ? setIsCreateDialogOpen(true) : setIsLoginDialogOpen(true)}
              >
                <Plus className="size-5" /> 그룹 생성
              </Button>
            </div>

            <div className="bg-gray-50 p-6 rounded-2xl border border-gray-100">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <Select value={majorCategory} onValueChange={(value) => { setMajorCategory(value); setMiddleCategory(""); setMinorCategory(""); setDetailCategory(""); }}>
                  <SelectTrigger className="bg-white h-12 rounded-xl font-semibold border-gray-200 justify-center text-center [&>span]:mx-auto relative">
                    <Filter className="size-4 mr-2 text-blue-500 absolute left-3" />
                    <SelectValue placeholder="대분류" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">전체</SelectItem>
                    {getMajorCategories().map((major) => <SelectItem key={major} value={major}>{major}</SelectItem>)}
                  </SelectContent>
                </Select>

                <Select value={middleCategory} onValueChange={(value) => { setMiddleCategory(value); setMinorCategory(""); setDetailCategory(""); }} disabled={!majorCategory || majorCategory === 'all'}>
                  <SelectTrigger className="bg-white h-12 rounded-xl font-semibold border-gray-200 justify-center text-center [&>span]:mx-auto">
                    <SelectValue placeholder="중분류" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">전체</SelectItem>
                    {getMiddleCategories().map((middle) => <SelectItem key={middle} value={middle}>{middle}</SelectItem>)}
                  </SelectContent>
                </Select>

                <Select value={minorCategory} onValueChange={(value) => { setMinorCategory(value); setDetailCategory(""); }} disabled={!middleCategory || middleCategory === 'all'}>
                  <SelectTrigger className="bg-white h-12 rounded-xl font-semibold border-gray-200 justify-center text-center [&>span]:mx-auto">
                    <SelectValue placeholder="소분류" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">전체</SelectItem>
                    {getMinorCategories().map((minor) => <SelectItem key={minor} value={minor}>{minor}</SelectItem>)}
                  </SelectContent>
                </Select>

                <Select value={detailCategory} onValueChange={setDetailCategory} disabled={!minorCategory || minorCategory === 'all'}>
                  <SelectTrigger className="bg-white h-12 rounded-xl font-semibold border-gray-200 justify-center text-center [&>span]:mx-auto">
                    <SelectValue placeholder="세분류" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">전체</SelectItem>
                    {getDetailCategories().map((detail) => <SelectItem key={detail} value={detail}>{detail}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>


            </div>
          </div>
        </div>

        <div className="max-w-6xl mx-auto px-6 py-12">
          <div className="mb-8 flex items-center justify-between">
            <span className="text-sm font-bold text-gray-500 uppercase tracking-widest">
              총 {filteredGroups.length}개의 참여 가능한 스터디 그룹
            </span>
          </div>

          {isLoading ? (
            <GroupCardSkeletonGrid count={6} />
          ) : displayGroups.length === 0 ? (
            <div className="text-center py-24 bg-white rounded-3xl border border-dashed border-gray-200 shadow-sm">
              <p className="text-gray-400 text-lg mb-6 font-medium">참여 가능한 스터디 그룹이 없습니다.</p>
            </div>
          ) : (
            <>
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8 mb-12">
                {displayGroups.map((group) => (
                  <GroupCard
                    key={group.id}
                    group={group}
                    onJoinRequest={handleJoinRequest}
                    isLoggedIn={isLoggedIn}
                    onLoginRequired={() => setIsLoginDialogOpen(true)}
                    isPending={pendingGroupIds.has(String(group.id))}
                  />
                ))}
              </div>

              {/* 페이지네이션 컨트롤 */}
              {totalPages > 1 && (
                <div className="flex items-center justify-center gap-2 py-8 border-t border-gray-100">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handlePrevPage}
                    disabled={currentPage === 0}
                    className="gap-1.5 font-bold text-gray-500 hover:text-blue-600 disabled:opacity-40"
                  >
                    <ChevronLeft className="size-4" />
                    이전
                  </Button>

                  <div className="flex items-center gap-1">
                    {getPageNumbers().map((pageNum, idx) => (
                      pageNum === '...' ? (
                        <span key={`ellipsis-${idx}`} className="px-2 text-gray-400 font-bold">...</span>
                      ) : (
                        <button
                          key={pageNum}
                          onClick={() => setCurrentPage(Number(pageNum) - 1)}
                          className={`cursor-pointer min-w-[40px] h-10 px-3 rounded-lg font-bold transition-all ${currentPage === Number(pageNum) - 1
                            ? "bg-blue-600 text-white shadow-md"
                            : "bg-white text-gray-600 hover:bg-gray-100 border border-gray-200"
                            }`}
                        >
                          {pageNum}
                        </button>
                      )
                    ))}
                  </div>

                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleNextPage}
                    disabled={currentPage === totalPages - 1}
                    className="gap-1.5 font-bold text-gray-500 hover:text-blue-600 disabled:opacity-40"
                  >
                    다음
                    <ChevronRight className="size-4" />
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
      <Footer />
      <CreateGroupDialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen} onSave={handleCreateGroup} />
      <LoginDialog open={isLoginDialogOpen} onOpenChange={setIsLoginDialogOpen} onSignupClick={() => navigateTo("signup")} />
    </div>
  );
}