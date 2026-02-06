import { useState, useEffect } from "react";
import { useAuth } from "@/app/contexts/AuthContext";
import { Header } from "@/app/components/Header";
import { Footer } from "@/app/components/Footer"; // 푸터 임포트 추가
import { Card } from "@/app/components/ui/card";
import { Button } from "@/app/components/ui/button";
import { Badge } from "@/app/components/ui/badge";
import { Avatar, AvatarFallback } from "@/app/components/ui/avatar";
import { Separator } from "@/app/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/app/components/ui/tabs";
import { Skeleton } from "@/app/components/ui/skeleton";
import {
  Edit,
  Mail,
  Users,
  Clock,
  LogOut,
  ChevronRight,
} from "lucide-react";
import { EditProfileDialog } from "@/app/components/EditProfileDialog";
import { ReportCard, Report } from "@/app/components/ReportCard";
import { useNavigation } from "@/app/contexts/NavigationContext";

import { groupService } from "@/services/groupService";
import { reportService } from "@/services/reportService";
import { userService } from "@/services/userService";
import { toast } from "sonner";

interface MyPageGroup {
  id: string;
  name: string;
  role: "leader" | "member";
  members: number;
  status: string;
  lastSession: string;
  hasActiveSession: boolean;
  deletedAt: string | null;
}

export function MyPage() {
  const { isLoggedIn, logout, user, refreshUser } = useAuth();
  const { navigateTo } = useNavigation();
  const [isEditProfileOpen, setIsEditProfileOpen] = useState(false);
  const [groups, setGroups] = useState<MyPageGroup[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [groupTab, setGroupTab] = useState<"active" | "ended">("active");

  // 로그인 체크 & 데이터 로딩 로직 유지
  useEffect(() => {
    if (!isLoggedIn) {
      alert("로그인이 필요합니다.");
      navigateTo("home");
      return;
    }

    const loadData = async () => {
      try {
        const [groupsData, reportsData] = await Promise.all([
          groupService.getUserGroups(),
          reportService.getUserReports()
        ]);

        // 백엔드 응답 확인
        console.log('[MyPage] 백엔드에서 받은 groupsData:', groupsData);

        const mappedGroups: MyPageGroup[] = groupsData.map((g) => {
          const deletedAt = g.deletedAt ? (Array.isArray(g.deletedAt)
            ? new Date(g.deletedAt[0], g.deletedAt[1] - 1, g.deletedAt[2], g.deletedAt[3] || 0, g.deletedAt[4] || 0, g.deletedAt[5] || 0).toISOString()
            : g.deletedAt)
            : null;

          // 디버깅용 로그
          console.log(`[MyPage] Group ${g.id} (${g.title}): hasActiveSession=${g.hasActiveSession}, deletedAt=${deletedAt}`);

          return {
            id: g.id,
            name: g.title,
            role: (g.isLeader ?? (g.createdBy === user?.nickname)) ? "leader" : "member" as "leader" | "member",
            members: g.currentMembers,
            status: "active",
            lastSession: g.createdAt,
            hasActiveSession: g.hasActiveSession ?? false,
            deletedAt: deletedAt
          };
        });

        setGroups(mappedGroups);
        setReports(reportsData);

        // 디버깅: 그룹 분류 확인
        // 운영 중: deletedAt === null (삭제되지 않은 그룹)
        // 종료: deletedAt !== null (삭제된 그룹)
        const activeGroups = mappedGroups.filter(g => {
          const isDeleted = g.deletedAt !== null && g.deletedAt !== undefined && g.deletedAt !== '';
          return !isDeleted; // 삭제되지 않은 그룹
        });
        const endedGroups = mappedGroups.filter(g => {
          const isDeleted = g.deletedAt !== null && g.deletedAt !== undefined && g.deletedAt !== '';
          return isDeleted; // 삭제된 그룹만
        });
        console.log(`[MyPage] 총 그룹: ${mappedGroups.length}, 운영 중: ${activeGroups.length}, 종료: ${endedGroups.length}`);
        console.log(`[MyPage] 운영 중 그룹:`, activeGroups.map(g => ({ id: g.id, name: g.name, hasActiveSession: g.hasActiveSession, deletedAt: g.deletedAt })));
        console.log(`[MyPage] 종료 그룹:`, endedGroups.map(g => ({ id: g.id, name: g.name, hasActiveSession: g.hasActiveSession, deletedAt: g.deletedAt })));

        // 운영 중인 그룹이 없으면 "종료" 탭을 기본으로 설정
        setGroupTab(activeGroups.length > 0 ? "active" : "ended");
      } catch (error) {
        console.error("Failed to load MyPage data:", error);
      } finally {
        setIsLoading(false);
      }
    };

    loadData();
  }, [isLoggedIn, navigateTo, user?.id]);

  const handleSaveProfile = async (profile: { name: string }) => {
    try {
      // 1. Backend API 호출
      await userService.updateProfile({ nickname: profile.name });

      // 2. AuthContext의 사용자 정보 새로고침
      await refreshUser();

      // 3. 성공 메시지 표시
      toast.success('프로필이 수정되었습니다.');

    } catch (error) {
      // 4. 실패 메시지 표시
      console.error('Failed to update profile:', error);
      toast.error('프로필 수정에 실패했습니다.');
    }
  };

  const handleViewReport = () => {
    navigateTo("report");
  };

  const handleGroupClick = (groupId: string) => {
    // [QA-리다이렉트] 절대 경로 이동
    window.location.href = `/groups/${groupId}`;
  };

  const handleLogout = async () => {
    if (confirm("로그아웃 하시겠습니까?")) {
      await logout();
      navigateTo("home");
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <Header />

      <div className="flex-1">
        {/* [변경 포인트] max-w-6xl 적용 및 레이아웃 정렬 */}
        <div className="max-w-6xl mx-auto px-6 py-10">
          <div className="grid lg:grid-cols-12 gap-10">

            {/* Left Sidebar - Profile */}
            <div className="lg:col-span-4">
              <Card className="p-8 sticky top-24 border-none shadow-sm ring-1 ring-gray-200/60 bg-white rounded-3xl">
                <div className="flex flex-col items-center text-center mb-8">
                  <Avatar className="size-28 mb-5 ring-4 ring-blue-50 shadow-inner">
                    <AvatarFallback className="bg-gradient-to-br from-blue-500 to-indigo-600 text-white text-3xl font-bold">
                      {user?.nickname?.charAt(0) || 'U'}
                    </AvatarFallback>
                  </Avatar>
                  <h2 className="text-2xl font-black text-gray-900 mb-2">{user?.nickname || '사용자'}</h2>
                  <div className="flex items-center gap-1.5 text-sm text-gray-500 font-medium mb-6">
                    <Mail className="size-4" />
                    <span>{user?.email || ''}</span>
                  </div>
                  <Button className="w-full gap-2 font-bold h-11 rounded-xl shadow-md shadow-blue-100 transition-transform active:scale-95" onClick={() => setIsEditProfileOpen(true)}>
                    <Edit className="size-4" />
                    프로필 수정
                  </Button>
                </div>

                <Separator className="my-8 opacity-50" />

                {/* Stats */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="text-center p-5 bg-blue-50/50 rounded-2xl ring-1 ring-blue-100/50">
                    <div className="text-2xl font-black text-blue-600">
                      {isLoading ? <Skeleton className="h-8 w-8 mx-auto" /> : groups.length}
                    </div>
                    <div className="text-[10px] text-blue-500 font-black mt-1 uppercase tracking-wider">참여 그룹</div>
                  </div>
                  <div className="text-center p-5 bg-green-50/50 rounded-2xl ring-1 ring-green-100/50">
                    <div className="text-2xl font-black text-green-600">
                      {isLoading ? <Skeleton className="h-8 w-8 mx-auto" /> : reports.length}
                    </div>
                    <div className="text-[10px] text-green-500 font-black mt-1 uppercase tracking-wider">분석 보고서</div>
                  </div>
                </div>

                <Button
                  variant="ghost"
                  className="w-full gap-2 mt-10 text-gray-400 hover:text-red-600 hover:bg-red-50 font-bold transition-colors rounded-xl"
                  onClick={handleLogout}
                >
                  <LogOut className="size-4" />
                  로그아웃
                </Button>
              </Card>
            </div>

            {/* Right Main Content */}
            <div className="lg:col-span-8">
              <Tabs defaultValue="groups" className="w-full">
                <TabsList className="bg-white p-1 rounded-2xl border mb-4 h-14 shadow-sm inline-flex w-full sm:w-auto">
                  <TabsTrigger value="groups" className="rounded-xl px-8 font-bold data-[state=active]:bg-blue-600 data-[state=active]:text-white transition-all">참여 그룹</TabsTrigger>
                  <TabsTrigger value="reports" className="rounded-xl px-8 font-bold data-[state=active]:bg-blue-600 data-[state=active]:text-white transition-all">분석 보고서</TabsTrigger>
                </TabsList>

                {/* Groups Tab */}
                <TabsContent value="groups" className="space-y-4 outline-none mt-0">
                  {/* 작은 토글 버튼 */}
                  <div className="flex items-center justify-end gap-2 mb-4">
                    <button
                      onClick={() => setGroupTab("active")}
                      className={`px-3 py-1.5 text-sm font-medium rounded-md transition-all ${groupTab === "active"
                          ? "bg-blue-600 text-white"
                          : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                        }`}
                    >
                      운영 중 <span className="ml-1 text-xs opacity-80">({isLoading ? "-" : groups.filter(g => {
                        const isDeleted = g.deletedAt !== null && g.deletedAt !== undefined && g.deletedAt !== '';
                        return !isDeleted;
                      }).length})</span>
                    </button>
                    <button
                      onClick={() => setGroupTab("ended")}
                      className={`px-3 py-1.5 text-sm font-medium rounded-md transition-all ${groupTab === "ended"
                          ? "bg-blue-600 text-white"
                          : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                        }`}
                    >
                      종료 <span className="ml-1 text-xs opacity-80">({isLoading ? "-" : groups.filter(g => {
                        const isDeleted = g.deletedAt !== null && g.deletedAt !== undefined && g.deletedAt !== '';
                        return isDeleted;
                      }).length})</span>
                    </button>
                  </div>

                  {/* 운영 중 탭 */}
                  {groupTab === "active" && (
                    <div className="space-y-6">
                      {isLoading ? (
                        Array.from({ length: 3 }).map((_, i) => (
                          <Card key={i} className="p-7 border-none shadow-sm ring-1 ring-gray-100 rounded-2xl bg-white">
                            <div className="space-y-3 w-full">
                              <Skeleton className="h-6 w-1/3" />
                              <Skeleton className="h-4 w-1/2" />
                            </div>
                          </Card>
                        ))
                      ) : groups.filter(g => {
                        const isDeleted = g.deletedAt !== null && g.deletedAt !== undefined && g.deletedAt !== '';
                        return !isDeleted; // 삭제되지 않은 그룹
                      }).length === 0 ? (
                        <Card className="p-12 border-none shadow-sm ring-1 ring-gray-100 rounded-2xl bg-white text-center">
                          <p className="text-gray-500 font-medium">운영 중인 그룹이 없습니다.</p>
                        </Card>
                      ) : (
                        groups.filter(g => {
                          const isDeleted = g.deletedAt !== null && g.deletedAt !== undefined && g.deletedAt !== '';
                          return !isDeleted; // 삭제되지 않은 그룹
                        }).map((group) => (
                          <Card
                            key={group.id}
                            className="p-7 hover:shadow-xl hover:-translate-y-1 transition-all border-none shadow-sm ring-1 ring-gray-100 group/card cursor-pointer bg-white rounded-2xl"
                            onClick={() => handleGroupClick(group.id)}
                          >
                            <div className="flex items-center justify-between">
                              <div className="flex-1">
                                <div className="flex items-center gap-3 mb-3">
                                  <h4 className="text-lg font-bold text-gray-900 group-hover/card:text-blue-600 transition-colors">{group.name}</h4>
                                  {group.role === "leader" && <Badge className="bg-yellow-400 text-yellow-900 font-bold border-none px-2 rounded-md">그룹장</Badge>}
                                  {group.hasActiveSession && <Badge className="bg-red-500 text-white font-bold border-none px-2 rounded-md animate-pulse">Live</Badge>}
                                </div>
                                <div className="flex items-center gap-6 text-sm text-gray-500 font-medium">
                                  <div className="flex items-center gap-1.5"><Users className="size-4 text-gray-400" /><span>{group.members}명</span></div>
                                  <div className="flex items-center gap-1.5"><Clock className="size-4 text-gray-400" /><span>{(() => {
                                    const dateStr = group.lastSession;
                                    if (!dateStr) return '-';
                                    // 백엔드 날짜가 UTC일 경우 한국 시간(+9) 보정을 위해 'Z'를 추가합니다.
                                    const normalizedDate = (dateStr && !dateStr.endsWith('Z')) ? `${dateStr}Z` : dateStr;
                                    const date = new Date(normalizedDate);
                                    if (isNaN(date.getTime())) return '-';
                                    return date.toLocaleDateString('ko-KR', { year: 'numeric', month: '2-digit', day: '2-digit' }).replace(/\. /g, '.').slice(0, -1);
                                  })()}</span></div>
                                </div>
                              </div>
                              <div className="flex items-center gap-3">
                                <Button size="sm" variant="ghost" className="hidden sm:flex font-bold text-gray-400 group-hover/card:text-blue-600 transition-colors">그룹 보기</Button>
                                <ChevronRight className="size-6 text-gray-300 group-hover/card:text-blue-500 group-hover/card:translate-x-1 transition-all" />
                              </div>
                            </div>
                          </Card>
                        ))
                      )}
                    </div>
                  )}

                  {/* 종료 탭 */}
                  {groupTab === "ended" && (
                    <div className="space-y-6">
                      {isLoading ? (
                        Array.from({ length: 3 }).map((_, i) => (
                          <Card key={i} className="p-7 border-none shadow-sm ring-1 ring-gray-100 rounded-2xl bg-white">
                            <div className="space-y-3 w-full">
                              <Skeleton className="h-6 w-1/3" />
                              <Skeleton className="h-4 w-1/2" />
                            </div>
                          </Card>
                        ))
                      ) : groups.filter(g => {
                        const isDeleted = g.deletedAt !== null && g.deletedAt !== undefined && g.deletedAt !== '';
                        return isDeleted; // 삭제된 그룹만
                      }).length === 0 ? (
                        <Card className="p-12 border-none shadow-sm ring-1 ring-gray-100 rounded-2xl bg-white text-center">
                          <p className="text-gray-500 font-medium">종료된 그룹이 없습니다.</p>
                        </Card>
                      ) : (
                        groups.filter(g => {
                          const isDeleted = g.deletedAt !== null && g.deletedAt !== undefined && g.deletedAt !== '';
                          return isDeleted; // 삭제된 그룹만
                        }).map((group) => (
                          <Card
                            key={group.id}
                            className="p-7 transition-all border-none shadow-sm ring-1 ring-gray-100 bg-white rounded-2xl opacity-80 cursor-not-allowed"
                          >
                            <div className="flex items-center justify-between">
                              <div className="flex-1">
                                <div className="flex items-center gap-3 mb-3">
                                  <h4 className="text-lg font-bold text-gray-600">{group.name}</h4>
                                  {group.role === "leader" && <Badge className="bg-yellow-400 text-yellow-900 font-bold border-none px-2 rounded-md">그룹장</Badge>}
                                  <Badge className="bg-gray-400 text-white font-bold border-none px-2 rounded-md">종료</Badge>
                                </div>
                                <div className="flex items-center gap-6 text-sm text-gray-400 font-medium">
                                  <div className="flex items-center gap-1.5"><Users className="size-4 text-gray-300" /><span>{group.members}명</span></div>
                                  <div className="flex items-center gap-1.5"><Clock className="size-4 text-gray-300" /><span>{(() => {
                                    const dateStr = group.lastSession;
                                    if (!dateStr) return '-';
                                    // 백엔드 날짜가 UTC일 경우 한국 시간(+9) 보정을 위해 'Z'를 추가합니다.
                                    const normalizedDate = (dateStr && !dateStr.endsWith('Z')) ? `${dateStr}Z` : dateStr;
                                    const date = new Date(normalizedDate);
                                    if (isNaN(date.getTime())) return '-';
                                    return date.toLocaleDateString('ko-KR', { year: 'numeric', month: '2-digit', day: '2-digit' }).replace(/\. /g, '.').slice(0, -1);
                                  })()}</span></div>
                                </div>
                              </div>
                              <div className="flex items-center gap-3">
                                <Button size="sm" variant="ghost" className="hidden sm:flex font-bold text-gray-300" disabled>그룹 보기</Button>
                                <ChevronRight className="size-6 text-gray-200" />
                              </div>
                            </div>
                          </Card>
                        ))
                      )}
                    </div>
                  )}
                </TabsContent>

                {/* Reports Tab */}
                <TabsContent value="reports" className="space-y-6 outline-none">
                  <h3 className="text-xl font-black text-gray-900 mb-4 px-2">
                    AI 분석 보고서 <span className="text-blue-600 ml-1">{isLoading ? "-" : reports.length}</span>
                  </h3>
                  {isLoading ? (
                    Array.from({ length: 3 }).map((_, i) => (
                      <Card key={i} className="p-7 w-full border-none shadow-sm ring-1 ring-gray-100 bg-white rounded-2xl">
                        <Skeleton className="h-6 w-3/4 mb-3" />
                        <Skeleton className="h-4 w-1/4" />
                      </Card>
                    ))
                  ) : (
                    reports.map((report) => (
                      <ReportCard
                        key={report.id}
                        report={report}
                        onViewDetails={handleViewReport}
                      />
                    ))
                  )}
                </TabsContent>
              </Tabs>
            </div>
          </div>
        </div>
      </div>

      {/* [변경 포인트] 최하단 푸터 추가 */}
      <Footer />

      <EditProfileDialog
        open={isEditProfileOpen}
        onOpenChange={setIsEditProfileOpen}
        onSave={handleSaveProfile}
        initialData={{ name: user?.nickname || '' }}
      />
    </div>
  );
}