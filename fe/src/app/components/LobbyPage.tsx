import { useState, useMemo, useEffect } from "react";
import { Plus, X, Filter } from "lucide-react";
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
import { Badge } from "@/app/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/app/components/ui/select";
import { groupService } from "@/services/groupService";
import { jobService, Job } from "@/services/jobService"; // jobService 추가

export function LobbyPage() {
  const { isLoggedIn, user } = useAuth();
  const { groups, addGroup, isLoading } = useGroups();
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isLoginDialogOpen, setIsLoginDialogOpen] = useState(false);

  // 직무 데이터 상태
  const [jobs, setJobs] = useState<Job[]>([]);
  const [jobsLoading, setJobsLoading] = useState(false);

  const [majorCategory, setMajorCategory] = useState<string>("");
  const [middleCategory, setMiddleCategory] = useState<string>("");
  const [minorCategory, setMinorCategory] = useState<string>("");
  const [detailCategory, setDetailCategory] = useState<string>("");

  const { navigateTo } = useNavigation();

  // Jobs 데이터 로드
  useEffect(() => {
    const loadJobs = async () => {
      setJobsLoading(true);
      try {
        const data = await jobService.getJobs();
        setJobs(data);
      } catch (error) {
        console.error("Failed to load jobs:", error);
      } finally {
        setJobsLoading(false);
      }
    };
    loadJobs();
  }, []);

  // Jobs 데이터를 기반으로 계층 구조 동적 생성 Helper Functions
  const getMajorCategories = () => {
    if (!jobs || !Array.isArray(jobs)) return [];
    return Array.from(new Set(jobs.map((j) => j.highLevel)));
  };

  const getMiddleCategories = () => {
    if (!jobs || !Array.isArray(jobs)) return [];
    return Array.from(new Set(jobs.filter(j => j.highLevel === majorCategory).map(j => j.midLevel)));
  };

  const getMinorCategories = () => {
    if (!jobs || !Array.isArray(jobs)) return [];
    return Array.from(new Set(jobs.filter(j => j.highLevel === majorCategory && j.midLevel === middleCategory).map(j => j.lowLevel)));
  };

  const getDetailCategories = () => {
    if (!jobs || !Array.isArray(jobs)) return [];
    return Array.from(new Set(jobs.filter(j => j.highLevel === majorCategory && j.midLevel === middleCategory && j.lowLevel === minorCategory).map(j => j.name)));
  };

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
      createdAt: "방금 전",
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

  // 내가 속한 그룹도 가리기 위해 그룹 정보 가져오기
  const [joinedGroupIds, setJoinedGroupIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (isLoggedIn) {
      groupService.getUserGroups().then(myGroups => {
        setJoinedGroupIds(new Set(myGroups.map(g => g.id)));
      });
    } else {
      setJoinedGroupIds(new Set());
    }
  }, [isLoggedIn]);

  const filteredGroups = useMemo(() => {
    return groups.filter((group) => {
      if (group.status === "full") return false;
      if (isLoggedIn && user && group.createdBy === user.nickname) return false;
      if (joinedGroupIds.has(group.id)) return false; // 내가 참여한 그룹 숨기기

      // 카테고리 필터링 로직 개선
      const matchesCategory =
        !majorCategory || majorCategory === "all" ||
        group.categories.some((category) => {
          // 카테고리 문자열이 "대분류/중분류/소분류/세분류" 형식이거나 부분 일치하는 경우 처리
          const parts = category.split("/");
          if (parts.length < 4) return false; // 형식이 맞지 않으면 패스 (혹은 유연하게 처리)

          const [major, middle, minor, detail] = parts;

          return (
            major === majorCategory &&
            (!middleCategory || middleCategory === "all" || middle === middleCategory) &&
            (!minorCategory || minorCategory === "all" || minor === minorCategory) &&
            (!detailCategory || detailCategory === "all" || detail === detailCategory)
          );
        });
      return matchesCategory;
    });
  }, [groups, majorCategory, middleCategory, minorCategory, detailCategory, isLoggedIn, user, joinedGroupIds]);

  return (
    <div className="min-h-screen bg-gray-50/50 flex flex-col">
      <Header />

      <div className="flex-1">
        {/* Hero & Filters Section */}
        <div className="bg-white border-b shadow-sm">
          <div className="max-w-6xl mx-auto px-6 py-10 md:py-14">
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 mb-10">
              <div>
                <h1 className="text-3xl md:text-4xl font-black text-gray-900 mb-3 tracking-tight">스터디 그룹 로비</h1>
                <p className="text-gray-500 text-lg font-medium">
                  원하는 직무의 스터디 그룹을 찾거나, 새로운 그룹을 만들어보세요.
                </p>
              </div>
              <Button
                size="lg"
                className="gap-2 px-8 h-14 rounded-2xl font-bold shadow-lg shadow-blue-100 hover:scale-105 transition-transform"
                onClick={() => {
                  if (!isLoggedIn) {
                    setIsLoginDialogOpen(true);
                    return;
                  }
                  setIsCreateDialogOpen(true);
                }}
              >
                <Plus className="size-5" />
                그룹 생성
              </Button>
            </div>

            <div className="bg-gray-50 p-6 rounded-2xl border border-gray-100">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* 대분류 선택 */}
                <Select value={majorCategory} onValueChange={(value) => {
                  setMajorCategory(value);
                  setMiddleCategory("");
                  setMinorCategory("");
                  setDetailCategory("");
                }}>
                  <SelectTrigger className="bg-white h-12 rounded-xl font-semibold border-gray-200">
                    <Filter className="size-4 mr-2 text-blue-500" />
                    <SelectValue placeholder="대분류" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">전체</SelectItem>
                    {getMajorCategories().map((major) => (
                      <SelectItem key={major} value={major}>{major}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                {/* 중분류 선택 */}
                <Select value={middleCategory} onValueChange={(value) => {
                  setMiddleCategory(value);
                  setMinorCategory("");
                  setDetailCategory("");
                }}
                  disabled={!majorCategory || majorCategory === 'all'}
                >
                  <SelectTrigger className="bg-white h-12 rounded-xl font-semibold border-gray-200">
                    <SelectValue placeholder="중분류" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">전체</SelectItem>
                    {getMiddleCategories().map((middle) => (
                      <SelectItem key={middle} value={middle}>{middle}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                {/* 소분류 선택 */}
                <Select value={minorCategory} onValueChange={(value) => {
                  setMinorCategory(value);
                  setDetailCategory("");
                }}
                  disabled={!middleCategory || middleCategory === 'all'}
                >
                  <SelectTrigger className="bg-white h-12 rounded-xl font-semibold border-gray-200">
                    <SelectValue placeholder="소분류" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">전체</SelectItem>
                    {getMinorCategories().map((minor) => (
                      <SelectItem key={minor} value={minor}>{minor}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                {/* 세분류 선택 */}
                <Select value={detailCategory} onValueChange={setDetailCategory}
                  disabled={!minorCategory || minorCategory === 'all'}
                >
                  <SelectTrigger className="bg-white h-12 rounded-xl font-semibold border-gray-200">
                    <SelectValue placeholder="세분류" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">전체</SelectItem>
                    {getDetailCategories().map((detail) => (
                      <SelectItem key={detail} value={detail}>{detail}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {(majorCategory && majorCategory !== "all") || (middleCategory && middleCategory !== "all") || (minorCategory && minorCategory !== "all") || (detailCategory && detailCategory !== "all") ? (
                <div className="flex flex-wrap items-center gap-2 mt-6 pt-6 border-t border-gray-200/60">
                  <span className="text-sm font-bold text-gray-400 mr-2 uppercase tracking-tight">Active Filters</span>
                  {majorCategory && majorCategory !== "all" && (
                    <Badge variant="secondary" className="gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 text-blue-600 border-blue-100 font-bold">
                      {majorCategory}
                      <X className="size-3.5 cursor-pointer hover:text-red-500 transition-colors" onClick={() => setMajorCategory("")} />
                    </Badge>
                  )}
                  {middleCategory && middleCategory !== "all" && (
                    <Badge variant="secondary" className="gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 text-blue-600 border-blue-100 font-bold">
                      {middleCategory}
                      <X className="size-3.5 cursor-pointer hover:text-red-500 transition-colors" onClick={() => setMiddleCategory("")} />
                    </Badge>
                  )}
                  {minorCategory && minorCategory !== "all" && (
                    <Badge variant="secondary" className="gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 text-blue-600 border-blue-100 font-bold">
                      {minorCategory}
                      <X className="size-3.5 cursor-pointer hover:text-red-500 transition-colors" onClick={() => setMinorCategory("")} />
                    </Badge>
                  )}
                  {detailCategory && detailCategory !== "all" && (
                    <Badge variant="secondary" className="gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 text-blue-600 border-blue-100 font-bold">
                      {detailCategory}
                      <X className="size-3.5 cursor-pointer hover:text-red-500 transition-colors" onClick={() => setDetailCategory("")} />
                    </Badge>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-gray-400 font-bold hover:text-gray-900"
                    onClick={() => {
                      setMajorCategory("");
                      setMiddleCategory("");
                      setMinorCategory("");
                      setDetailCategory("");
                    }}
                  >
                    전체 초기화
                  </Button>
                </div>
              ) : null}
            </div>
          </div>
        </div>

        {/* Group List Section */}
        <div className="max-w-6xl mx-auto px-6 py-12">
          <div className="mb-8 flex items-center justify-between">
            <span className="text-sm font-bold text-gray-500 uppercase tracking-widest">
              {filteredGroups.length} 스터디 그룹 발견
            </span>
          </div>

          {isLoading ? (
            <GroupCardSkeletonGrid count={6} />
          ) : filteredGroups.length === 0 ? (
            <div className="text-center py-24 bg-white rounded-3xl border border-dashed border-gray-200 shadow-sm">
              <p className="text-gray-400 text-lg mb-6 font-medium">일치하는 검색 결과가 없습니다.</p>
              <Button
                variant="outline"
                className="font-bold border-gray-200"
                onClick={() => {
                  if (!isLoggedIn) {
                    setIsLoginDialogOpen(true);
                    return;
                  }
                  setIsCreateDialogOpen(true);
                }}
              >
                새 그룹 만들기
              </Button>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
              {filteredGroups.map((group) => (
                <GroupCard
                  key={group.id}
                  group={group}
                  onJoinRequest={handleJoinRequest}
                  isLoggedIn={isLoggedIn}
                  onLoginRequired={() => setIsLoginDialogOpen(true)}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* [변경 포인트] 최하단 푸터 추가 */}
      <Footer />

      <CreateGroupDialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen} onSave={handleCreateGroup} />
      <LoginDialog open={isLoginDialogOpen} onOpenChange={setIsLoginDialogOpen} />
    </div>
  );
}