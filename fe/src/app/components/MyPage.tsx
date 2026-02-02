import { useState, useEffect } from "react";
import { useAuth } from "@/app/contexts/AuthContext";
import { Header } from "@/app/components/Header";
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
} from "lucide-react";
import { EditProfileDialog } from "@/app/components/EditProfileDialog";
import { ReportCard, Report } from "@/app/components/ReportCard";
import { useNavigation } from "@/app/contexts/NavigationContext";

import { groupService } from "@/services/groupService";
import { reportService } from "@/services/reportService";

// Mock data
const MOCK_USER = {
  name: "김철수",
  email: "chulsoo@example.com",
};

// MOCK_GROUPS and MOCK_REPORTS removed - using services instead

export function MyPage() {
  const { isLoggedIn, logout } = useAuth();
  const { navigateTo, setSelectedGroupId } = useNavigation();
  const [isEditProfileOpen, setIsEditProfileOpen] = useState(false);
  const [userProfile, setUserProfile] = useState(MOCK_USER);
  const [groups, setGroups] = useState<any[]>([]); // Using any[] temporarily for simplicity or define specific type
  const [reports, setReports] = useState<Report[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // 로그인 체크 & 데이터 로딩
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

        // Transform group data to match UI needs if necessary. 
        // groupService returns Group[] which might need mapping to the shape used in MyPage
        // For now, let's map it based on what groupService actually returns vs what MyPage expects.
        // MyPage MOCK_GROUPS had: id, name, role, members, status, lastSession
        // groupService returns Group interface: id, title, description...

        const mappedGroups = groupsData.map((g: any) => ({
          id: g.id,
          name: g.title,
          role: g.createdBy === "김철수" ? "leader" : "member", // Simple assumption for demo
          members: g.currentMembers,
          status: g.status === "recruiting" ? "active" : "completed", // Mapping status
          lastSession: g.createdAt // using createdAt as placeholder for lastSession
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
  }, [isLoggedIn, navigateTo]);

  const handleSaveProfile = (profile: { name: string }) => {
    setUserProfile({ ...userProfile, ...profile });
  };

  const handleViewReport = () => {
    navigateTo("report");
  };

  const handleGroupClick = (groupId: string) => {
    setSelectedGroupId(groupId);
    navigateTo("group");
  };

  const handleLogout = async () => {
    if (confirm("로그아웃 하시겠습니까?")) {
      await logout();
      navigateTo("home");
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <Header />

      {/* [수정 포인트] max-w-6xl 적용 및 mx-auto 중앙 정렬 */}
      <div className="max-w-6xl mx-auto px-6 py-10">
        <div className="grid lg:grid-cols-3 gap-8">
          {/* Left Sidebar - Profile */}
          <div className="lg:col-span-1">
            <Card className="p-6 sticky top-24 border-none shadow-sm ring-1 ring-gray-200/60">
              <div className="flex flex-col items-center text-center mb-6">
                <Avatar className="size-24 mb-4">
                  <AvatarFallback className="bg-blue-100 text-blue-600 text-3xl font-bold">
                    {userProfile.name.charAt(0)}
                  </AvatarFallback>
                </Avatar>
                <h2 className="text-2xl font-bold text-gray-900 mb-1">
                  {userProfile.name}
                </h2>
                <div className="flex items-center gap-1 text-sm text-gray-500 mb-4 font-medium">
                  <Mail className="size-4" />
                  <span>{userProfile.email}</span>
                </div>
                <Button className="w-full gap-2 font-bold" onClick={() => setIsEditProfileOpen(true)}>
                  <Edit className="size-4" />
                  프로필 수정
                </Button>
              </div>

              <Separator className="my-6 opacity-60" />

              {/* Stats */}
              <div className="grid grid-cols-2 gap-4 mb-6">
                <div className="text-center p-4 bg-blue-50/50 rounded-xl border border-blue-100/50">
                  <div className="text-2xl font-bold text-blue-600">
                    {isLoading ? <Skeleton className="h-8 w-8 mx-auto" /> : groups.length}
                  </div>
                  <div className="text-xs text-gray-500 font-bold mt-1 uppercase tracking-tight">참여 그룹</div>
                </div>
                <div className="text-center p-4 bg-green-50/50 rounded-xl border border-green-100/50">
                  <div className="text-2xl font-bold text-green-600">
                    {isLoading ? <Skeleton className="h-8 w-8 mx-auto" /> : reports.length}
                  </div>
                  <div className="text-xs text-gray-500 font-bold mt-1 uppercase tracking-tight">분석 보고서</div>
                </div>
              </div>

              <Separator className="my-6 opacity-60" />

              {/* Logout Button */}
              <Button
                variant="outline"
                className="w-full gap-2 text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200 font-bold transition-colors"
                onClick={handleLogout}
              >
                <LogOut className="size-4" />
                로그아웃
              </Button>
            </Card>
          </div>

          {/* Right Content - Tabs */}
          <div className="lg:col-span-2">
            <Tabs defaultValue="groups" className="w-full">
              <TabsList className="grid w-full grid-cols-2 mb-8 bg-white border h-14 p-1 rounded-2xl shadow-sm">
                <TabsTrigger value="groups" className="rounded-xl font-bold data-[state=active]:bg-gray-900 data-[state=active]:text-white transition-all">참여 그룹</TabsTrigger>
                <TabsTrigger value="reports" className="rounded-xl font-bold data-[state=active]:bg-gray-900 data-[state=active]:text-white transition-all">분석 보고서</TabsTrigger>
              </TabsList>

              {/* Groups Tab */}
              <TabsContent value="groups" className="space-y-4 focus-visible:outline-none">
                <div className="flex items-center justify-between mb-4 px-2">
                  <h3 className="text-xl font-bold text-gray-900 tracking-tight">
                    참여 중인 그룹 ({isLoading ? "-" : groups.filter(g => g.status === "active").length})
                  </h3>
                </div>

                {isLoading ? (
                  // Skeleton Loader for Groups
                  Array.from({ length: 3 }).map((_, i) => (
                    <Card key={i} className="p-6 border-none shadow-sm ring-1 ring-gray-100">
                      <div className="flex justify-between">
                        <div className="space-y-3 w-full">
                          <Skeleton className="h-6 w-1/3" />
                          <div className="flex gap-2">
                            <Skeleton className="h-5 w-16" />
                            <Skeleton className="h-5 w-16" />
                          </div>
                          <Skeleton className="h-4 w-1/2" />
                        </div>
                        <Skeleton className="h-8 w-20" />
                      </div>
                    </Card>
                  ))
                ) : (
                  groups.map((group) => (
                    <Card
                      key={group.id}
                      className="p-6 hover:shadow-md transition-all cursor-pointer border-none shadow-sm ring-1 ring-gray-100 hover:ring-blue-200 group/card"
                      onClick={() => handleGroupClick(group.id)}
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            <h4 className="text-lg font-bold text-gray-900 group-hover/card:text-blue-600 transition-colors">{group.name}</h4>
                            {group.role === "leader" && (
                              <Badge className="bg-yellow-100 text-yellow-700 border-none font-bold">그룹장</Badge>
                            )}
                            {group.status === "active" ? (
                              <Badge className="bg-green-100 text-green-700 border-none font-bold">
                                <Radio className="size-3 mr-1 animate-pulse" />
                                세션 진행 중
                              </Badge>
                            ) : (
                              <Badge variant="secondary" className="border-none font-bold">종료</Badge>
                            )}
                          </div>
                          <div className="flex items-center gap-5 text-sm text-gray-500 font-medium">
                            <div className="flex items-center gap-1.5">
                              <Users className="size-4 opacity-70" />
                              <span>{group.members}명</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <Clock className="size-4 opacity-70" />
                              <span>마지막 세션: {group.lastSession}</span>
                            </div>
                          </div>
                        </div>
                        <Button size="sm" variant="ghost" className="font-bold text-gray-400 group-hover/card:text-blue-600 transition-colors">그룹 보기</Button>
                      </div>
                    </Card>
                  ))}
                )}
              </TabsContent>

              {/* Reports Tab */}
              <TabsContent value="reports" className="space-y-4 focus-visible:outline-none">
                <div className="flex items-center justify-between mb-4 px-2">
                  <h3 className="text-xl font-bold text-gray-900 tracking-tight">
                    AI 분석 보고서 ({reports.length})
                  </h3>
                </div>

                {isLoading ? (
                  // Skeleton Loader for Reports
                  Array.from({ length: 3 }).map((_, i) => (
                    <Card key={i} className="p-6 w-full">
                      <div className="space-y-3">
                        <Skeleton className="h-6 w-3/4" />
                        <div className="flex gap-4">
                          <Skeleton className="h-4 w-24" />
                          <Skeleton className="h-4 w-24" />
                        </div>
                      </div>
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

      {/* Edit Profile Dialog */}
      <EditProfileDialog
        open={isEditProfileOpen}
        onOpenChange={setIsEditProfileOpen}
        onSave={handleSaveProfile}
        initialData={userProfile}
      />
    </div>
  );
}