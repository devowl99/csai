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
  Radio,
  ChevronRight,
} from "lucide-react";
import { EditProfileDialog } from "@/app/components/EditProfileDialog";
import { ReportCard, Report } from "@/app/components/ReportCard";
import { useNavigation } from "@/app/contexts/NavigationContext";

import { groupService } from "@/services/groupService";
import { reportService } from "@/services/reportService";
import { userService } from "@/services/userService";
import { toast } from "sonner";

export function MyPage() {
  const { isLoggedIn, logout, user, refreshUser } = useAuth();
  const { navigateTo, setSelectedGroupId } = useNavigation();
  const [isEditProfileOpen, setIsEditProfileOpen] = useState(false);
  const [groups, setGroups] = useState<import('@/types/api').Group[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [isLoading, setIsLoading] = useState(true);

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

        const mappedGroups = groupsData.map((g) => ({
          id: g.id,
          name: g.title,
          role: g.createdBy === user?.nickname ? "leader" : "member",
          members: g.currentMembers,
          status: "active", // [QA-상태 로직] 기존: g.status === "recruiting" ? "active" : "completed". 수정: 항상 active (또는 recruiting 등 추가 로직)
          lastSession: g.createdAt
        }));

        setGroups(mappedGroups);
        setReports(reportsData);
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
                <TabsList className="bg-white p-1 rounded-2xl border mb-8 h-14 shadow-sm inline-flex w-full sm:w-auto">
                  <TabsTrigger value="groups" className="rounded-xl px-8 font-bold data-[state=active]:bg-blue-600 data-[state=active]:text-white transition-all">참여 그룹</TabsTrigger>
                  <TabsTrigger value="reports" className="rounded-xl px-8 font-bold data-[state=active]:bg-blue-600 data-[state=active]:text-white transition-all">분석 보고서</TabsTrigger>
                </TabsList>

                {/* Groups Tab */}
                <TabsContent value="groups" className="space-y-6 outline-none">
                  <h3 className="text-xl font-black text-gray-900 mb-4 px-2">
                    참여 중인 그룹 <span className="text-blue-600 ml-1">{isLoading ? "-" : groups.filter(g => g.status === "active").length}</span>
                  </h3>

                  {isLoading ? (
                    Array.from({ length: 3 }).map((_, i) => (
                      <Card key={i} className="p-7 border-none shadow-sm ring-1 ring-gray-100 rounded-2xl bg-white">
                        <div className="space-y-3 w-full">
                          <Skeleton className="h-6 w-1/3" />
                          <Skeleton className="h-4 w-1/2" />
                        </div>
                      </Card>
                    ))
                  ) : (
                    groups.map((group) => (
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
                              {/* [QA-상태 로직] 항상 진행 중(활성) 상태로 표시 (종료 여부 필드 부재로 인한 임시 조치, 혹은 종료되지 않은 조건 적용) */}
                              {group.status === "active" ? (
                                <Badge className="bg-green-100 text-green-700 border-green-200 font-bold rounded-md">운영 중</Badge>
                              ) : (
                                <Badge variant="secondary" className="font-bold rounded-md">종료</Badge>
                              )}
                            </div>
                            <div className="flex items-center gap-6 text-sm text-gray-500 font-medium">
                              <div className="flex items-center gap-1.5"><Users className="size-4 text-gray-400" /><span>{group.members}명</span></div>
                              {/* [QA-포맷팅] 날짜 형식 YYYY.MM.DD 적용 */}
                              <div className="flex items-center gap-1.5"><Clock className="size-4 text-gray-400" /><span>{(() => {
                                const dateStr = group.lastSession;
                                if (!dateStr) return '-';
                                const date = new Date(dateStr);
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