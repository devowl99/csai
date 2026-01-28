import { useState, useEffect } from "react";
import { Header } from "@/app/components/Header";
import { useNavigation } from "@/app/contexts/NavigationContext";
import { useGroups, CURRENT_USER_ID } from "@/app/contexts/GroupContext";
import { LoginDialog } from "@/app/components/LoginDialog";
import { Button } from "@/app/components/ui/button";
import { Card } from "@/app/components/ui/card";
import { Badge } from "@/app/components/ui/badge";
import { Avatar, AvatarFallback } from "@/app/components/ui/avatar";
import { Separator } from "@/app/components/ui/separator";
import { ArrowLeft, Lock, Video, Users, User, Clock, Crown, Radio } from "lucide-react";
import { GroupNotes } from "@/app/components/GroupNotes";

export function GroupDetailPage({ isLoggedIn, setIsLoggedIn }: { isLoggedIn: boolean; setIsLoggedIn: (value: boolean) => void }) {
  const { navigateTo, selectedGroupId } = useNavigation();
  const { getGroup, getGroupMembers } = useGroups();
  const [isLoginDialogOpen, setIsLoginDialogOpen] = useState(false);

  const handleLogin = () => {
    setIsLoggedIn(true);
    setIsLoginDialogOpen(false);
  };

  const handleSignupClick = () => {
    setIsLoginDialogOpen(false);
    navigateTo("signup");
  };

  // Get group data from context
  const group = selectedGroupId ? getGroup(selectedGroupId) : undefined;
  const members = selectedGroupId ? getGroupMembers(selectedGroupId) : [];

  // Check if current user is a member of this group (only if logged in)
  const isMember = isLoggedIn && members.some((member) => member.id === CURRENT_USER_ID);

  // Show alert and redirect if not logged in or not a member
  useEffect(() => {
    if (!group) {
      alert("그룹을 찾을 수 없습니다");
      navigateTo("lobby");
      return;
    }
    
    if (!isLoggedIn) {
      alert("로그인이 필요합니다");
      setIsLoginDialogOpen(true);
      navigateTo("lobby");
      return;
    }
    
    if (!isMember) {
      alert("스터디 그룹의 멤버만 상세 정보를 확인할 수 있습니다");
      navigateTo("lobby");
    }
  }, [group, isMember, isLoggedIn, navigateTo]);

  const handleStartSession = () => {
    navigateTo("interview");
  };

  // If not a member, show access denied
  if (!isMember) {
    return (
      <>
        <div className="min-h-screen bg-gray-50">
          <Header isLoggedIn={isLoggedIn} setIsLoggedIn={setIsLoggedIn} />
          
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
                  <div className="size-20 rounded-full bg-red-100 flex items-center justify-center">
                    <Lock className="size-10 text-red-600" />
                  </div>
                </div>
                
                <h1 className="text-2xl font-bold text-gray-900 mb-3">
                  접근 권한이 없습니다
                </h1>
                
                <p className="text-gray-600 mb-6">
                  이 스터디 그룹의 멤버만 상세 정보를 확인할 수 있습니다.
                </p>

                <Button 
                  size="lg" 
                  onClick={() => {
                    setIsLoginDialogOpen(true);
                  }}
                >
                  로그인
                </Button>
              </Card>
            </div>
          </div>
        </div>
        
        <LoginDialog 
          open={isLoginDialogOpen} 
          onOpenChange={setIsLoginDialogOpen} 
          onLogin={handleLogin} 
          onSignupClick={handleSignupClick}
        />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Header isLoggedIn={isLoggedIn} setIsLoggedIn={setIsLoggedIn} />
      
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
                  {group?.title}
                </h1>
                {group?.hasActiveSession && (
                  <Badge className="bg-green-100 text-green-700 border-green-300 gap-1 px-2 py-1">
                    <Radio className="size-3 animate-pulse" />
                    세션 진행 중
                  </Badge>
                )}
              </div>
              <p className="text-gray-600 mb-3">{group?.description}</p>
              <div className="flex flex-wrap gap-2">
                {group?.categories.map((category) => (
                  <Badge key={category} variant="outline">
                    {category}
                  </Badge>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              {group?.hasActiveSession ? (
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
                <Button size="lg" className="gap-2" onClick={handleStartSession}>
                  <Video className="size-5" />
                  면접 세션 시작
                </Button>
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
                  멤버 ({members.length}/{group?.maxMembers})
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
                    <p className="font-medium">{group?.createdBy}</p>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <Clock className="size-4 text-gray-400 mt-0.5" />
                  <div>
                    <p className="text-gray-500">생성일</p>
                    <p className="font-medium">{group?.createdAt}</p>
                  </div>
                </div>
              </div>

              <Separator className="my-4" />

              <Button variant="destructive" className="w-full" size="sm">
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