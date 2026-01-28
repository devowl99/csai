import { useState, useEffect } from "react";
import { useAuth } from "@/app/contexts/AuthContext";
import { Header } from "@/app/components/Header";
import { useNavigation } from "@/app/contexts/NavigationContext";
import { CURRENT_USER_ID } from "@/app/contexts/GroupContext";
import { groupService } from "@/services/groupService";
import { aiService } from "@/services/aiService";
import { GroupDetail } from "@/types/api";
import { LoginDialog } from "@/app/components/LoginDialog";
import { Button } from "@/app/components/ui/button";
import { Card } from "@/app/components/ui/card";
import { Badge } from "@/app/components/ui/badge";
import { Avatar, AvatarFallback } from "@/app/components/ui/avatar";
import { Separator } from "@/app/components/ui/separator";
import { ArrowLeft, Lock, Video, Users, User, Clock, Crown, Radio, Loader2, LogIn, LogOut } from "lucide-react";
import { GroupNotes } from "@/app/components/GroupNotes";

export function GroupDetailPage() {
  const { isLoggedIn, user } = useAuth();
  const { navigateTo, selectedGroupId } = useNavigation();

  const [group, setGroup] = useState<GroupDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoginDialogOpen, setIsLoginDialogOpen] = useState(false);

  const handleLogin = () => {
    setIsLoginDialogOpen(false);
  };

  const handleSignupClick = () => {
    setIsLoginDialogOpen(false);
    navigateTo("signup");
  };

  const loadGroupDetail = async () => {
    if (!selectedGroupId) return;
    setIsLoading(true);
    try {
      const data = await groupService.getGroupDetail(selectedGroupId);
      setGroup(data);
    } catch (error) {
      console.error("Failed to load group detail:", error);
      alert("그룹 정보를 불러올 수 없습니다.");
      navigateTo("lobby");
    } finally {
      setIsLoading(false);
    }
  };

  // Fetch group data
  useEffect(() => {
    if (!selectedGroupId) {
      navigateTo("lobby");
      return;
    }
    loadGroupDetail();
  }, [selectedGroupId, navigateTo]);

  // Check if current user is a member
  const members = group?.members || [];
  const isMember = isLoggedIn && members.some((member) => member.id === CURRENT_USER_ID);

  // Show access denied alert if loaded but denied
  useEffect(() => {
    if (isLoading || !group) return;

    if (!isLoggedIn) {
      // Don't alert here, let UI show access denied card
      return;
    }

    if (!isMember) {
      // Don't alert here either, UI handles it
    }
  }, [isLoading, group, isMember, isLoggedIn]);

  const handleGenerateTopics = async () => {
    if (!group) return;

    // Optimistic UI or simple alert
    if (confirm("AI 면접 주제를 생성하시겠습니까?\n직무 태그를 기반으로 면접 질문이 생성됩니다.")) {
      try {
        await aiService.generateTopics(Number(group.id));
        alert("AI 주제 생성 요청이 접수되었습니다.\n잠시 후 주제가 업데이트됩니다.");
      } catch (error) {
        console.error("Failed to generate topics:", error);
        alert("주제 생성 요청에 실패했습니다.");
      }
    }
  };

  const handleStartSession = () => {
    navigateTo("interview-prep");
  };

  const handleJoinGroup = async () => {
    if (!group) return;
    if (confirm(`'${group.title}' 그룹에 참여하시겠습니까?`)) {
      setIsLoading(true);
      try {
        await groupService.joinGroup(group.id);
        await loadGroupDetail(); // Reload data
        alert("그룹에 참여하였습니다.");
      } catch (error) {
        alert("그룹 참여에 실패했습니다: " + (error as Error).message);
        setIsLoading(false); // loadGroupDetail failed or skipped
      }
    }
  };

  const handleLeaveGroup = async () => {
    if (!group) return;
    if (confirm("정말로 이 그룹을 나가시겠습니까?")) {
      setIsLoading(true);
      try {
        await groupService.leaveGroup(group.id);
        await loadGroupDetail(); // Reload data
        alert("그룹에서 나갔습니다.");
      } catch (error) {
        alert("그룹 나가기에 실패했습니다.");
        setIsLoading(false);
      }
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Header />
        <div className="flex justify-center items-center h-[calc(100vh-64px)]">
          <Loader2 className="h-12 w-12 animate-spin text-blue-500" />
        </div>
      </div>
    );
  }

  if (!group) return null;

  // If not a member, show access denied with Join button
  if (!isMember) {
    return (
      <>
        <div className="min-h-screen bg-gray-50">
          <Header />

          <div className="container mx-auto px-4 py-8">
            <div className="max-w-2xl mx-auto">
              <Button
                variant="ghost"
                className="gap-2 mb-6"
                onClick={() => navigateTo("lobby")}
              >
                <ArrowLeft className="size-4" />
                로비로 돌아가기
              </Button>

              <Card className="p-12 text-center">
                <div className="flex justify-center mb-6">
                  <div className="size-20 rounded-full bg-gray-100 flex items-center justify-center">
                    <Lock className="size-10 text-gray-500" />
                  </div>
                </div>

                <h1 className="text-2xl font-bold text-gray-900 mb-3">
                  비공개 그룹입니다
                </h1>

                <p className="text-gray-600 mb-8">
                  이 스터디 그룹의 멤버만 상세 정보를 확인할 수 있습니다.<br />
                  스터디에 참여하여 함께 준비해보세요!
                </p>

                {isLoggedIn ? (
                  <Button
                    size="lg"
                    className="gap-2 w-full max-w-xs"
                    onClick={handleJoinGroup}
                  >
                    <LogIn className="size-4" />
                    그룹 참여하기
                  </Button>
                ) : (
                  <Button
                    size="lg"
                    className="gap-2 w-full max-w-xs"
                    onClick={() => setIsLoginDialogOpen(true)}
                  >
                    <LogIn className="size-4" />
                    로그인하고 참여하기
                  </Button>
                )}
              </Card>
            </div>
          </div>
        </div>

        <LoginDialog
          open={isLoginDialogOpen}
          onOpenChange={setIsLoginDialogOpen}
          onSignupClick={handleSignupClick}
        />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Header />

      {/* Header */}
      <div className="bg-white border-b">
        <div className="container mx-auto px-4 py-6">
          <Button
            variant="ghost"
            className="gap-2 mb-4"
            onClick={() => navigateTo("lobby")}
          >
            <ArrowLeft className="size-4" />
            로비로 돌아가기
          </Button>

          <div className="flex flex-col lg:flex-row gap-6 items-start lg:items-center justify-between">
            <div className="flex-1">
              <div className="flex items-center gap-3 mb-2">
                <h1 className="text-3xl font-bold text-gray-900">
                  {group.title}
                </h1>
                {group.hasActiveSession && (
                  <Badge className="bg-green-100 text-green-700 border-green-300 gap-1 px-2 py-1">
                    <Radio className="size-3 animate-pulse" />
                    세션 진행 중
                  </Badge>
                )}
              </div>
              <p className="text-gray-600 mb-3">{group.description}</p>
              <div className="flex flex-wrap gap-2">
                {group.categories.map((category) => (
                  <Badge key={category} variant="outline">
                    {category}
                  </Badge>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              {group.hasActiveSession ? (
                <>
                  <Button
                    size="lg"
                    className="gap-2 bg-green-600 hover:bg-green-700"
                    onClick={handleStartSession}
                  >
                    <Video className="size-5" />
                    세션 참여하기
                  </Button>
                  <div className="text-center text-sm text-gray-600">
                    <p>{group.sessionStartedAt} 시작 · {group.activeParticipants}명 참여 중</p>
                  </div>
                </>
              ) : (
                <>
                  <Button size="lg" className="gap-2" onClick={handleStartSession}>
                    <Video className="size-5" />
                    면접 세션 시작
                  </Button>

                  {isMember && group.createdBy === user?.nickname && (
                    <Button
                      size="lg"
                      variant="outline"
                      className="gap-2 border-purple-500 text-purple-600 hover:bg-purple-50"
                      onClick={handleGenerateTopics}
                    >
                      <Crown className="size-5" />
                      AI 주제 생성 요청
                    </Button>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto">
          <div className="grid lg:grid-cols-3 gap-6">
            {/* Members Card */}
            <Card className="p-6 lg:col-span-2">
              <div className="flex items-center gap-2 mb-4">
                <Users className="size-5 text-blue-600" />
                <h3 className="font-bold text-lg">
                  멤버 ({members.length}/{group.maxMembers})
                </h3>
              </div>

              <div className="space-y-3">
                {members.map((member) => (
                  <div key={member.id} className="flex items-center gap-3">
                    <Avatar>
                      <AvatarFallback className="bg-blue-100 text-blue-600">
                        {member.name.charAt(0)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-sm">{member.name}</span>
                        {member.role === "leader" && (
                          <Crown className="size-4 text-yellow-500" />
                        )}
                      </div>
                      <p className="text-xs text-gray-500">{member.joinedAt} 가입</p>
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            {/* Group Info Card */}
            <Card className="p-6">
              <h3 className="font-bold text-lg mb-4">그룹 정보</h3>
              <div className="space-y-3 text-sm">
                <div className="flex items-start gap-2">
                  <User className="size-4 text-gray-400 mt-0.5" />
                  <div>
                    <p className="text-gray-500">그룹장</p>
                    <p className="font-medium">{group.createdBy}</p>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <Clock className="size-4 text-gray-400 mt-0.5" />
                  <div>
                    <p className="text-gray-500">생성일</p>
                    <p className="font-medium">{group.createdAt}</p>
                  </div>
                </div>
              </div>

              <Separator className="my-4" />

              <Button
                variant="destructive"
                className="w-full gap-2"
                size="sm"
                onClick={handleLeaveGroup}
              >
                <LogOut className="size-4" />
                그룹 나가기
              </Button>
            </Card>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto">
          <GroupNotes groupId={selectedGroupId} />
        </div>
      </div>
    </div>
  );
}