import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "@/app/contexts/AuthContext";
import { Header } from "@/app/components/Header";
import { Footer } from "@/app/components/Footer"; // 푸터 임포트 추가
import { useNavigation } from "@/app/contexts/NavigationContext";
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
import { sessionService } from "@/services/sessionService";
import { ActiveSessionResponse } from "@/types/backend";
import { toast } from "sonner";

export function GroupDetailPage() {
  const { isLoggedIn, user } = useAuth();
  const { navigateTo } = useNavigation();
  const navigate = useNavigate();


  const formatDate = (dateString: string | undefined) => {
    if (!dateString) return '-';
    try {
      // 백엔드 날짜가 UTC일 경우 한국 시간(+9) 보정을 위해 'Z'를 추가합니다.
      const normalizedDate = (dateString && !dateString.endsWith('Z')) ? `${dateString}Z` : dateString;
      return new Date(normalizedDate).toLocaleDateString('ko-KR', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      }).replace(/\. /g, '.').slice(0, -1);
    } catch (e) {
      return dateString;
    }
  };

  const { groupId } = useParams<{ groupId: string }>();

  const [group, setGroup] = useState<GroupDetail | null>(null);
  const [activeSession, setActiveSession] = useState<ActiveSessionResponse | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [topicGenerated, setTopicGenerated] = useState(false);
  const [questionGenerated, setQuestionGenerated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoginDialogOpen, setIsLoginDialogOpen] = useState(false);

  const handleSignupClick = () => {
    setIsLoginDialogOpen(false);
    navigateTo("signup");
  };

  const loadGroupDetail = async () => {
    if (!groupId) return;
    setIsLoading(true);
    try {
      const [groupData, sessionData] = await Promise.all([
        groupService.getGroupDetail(groupId),
        sessionService.getActiveSession(Number(groupId))
      ]);
      setGroup(groupData);
      setActiveSession(sessionData);
    } catch (error) {
      console.error("Failed to load group detail:", error);
      alert("그룹 정보를 불러올 수 없습니다.");
      navigateTo("lobby");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!groupId) {
      navigateTo("lobby");
      return;
    }
    loadGroupDetail();
  }, [groupId, navigateTo]);

  // 주제/질문 생성 완료 상태 추적
  useEffect(() => {
    if (topicGenerated && questionGenerated) {
      setIsGenerating(false);
      setTopicGenerated(false);
      setQuestionGenerated(false);
    }
  }, [topicGenerated, questionGenerated]);

  // 커스텀 SSE 이벤트 리스너 (전역 이벤트로 전파됨)
  useEffect(() => {
    if (!user || !groupId) return;

    const handleCustomEvent = (e: Event) => {
      const customEvent = e as CustomEvent<{ type: string; data: any }>;
      const { type, data } = customEvent.detail;

      try {
        // AI 생성 완료 이벤트
        if (type === "ai-generation-complete" && data.groupId === Number(groupId)) {
          if (data.type === "topics") {
            setTopicGenerated(true);
          } else if (data.type === "questions") {
            setQuestionGenerated(true);
          }
        }

        // 세션 시작 이벤트
        if (type === "session-started" && data.groupId === Number(groupId)) {
          // 최신 세션 정보를 API로 가져와서 업데이트
          sessionService.getActiveSession(Number(groupId))
            .then(session => {
              setActiveSession(session);
            })
            .catch(err => {
              console.error("[GroupDetailPage] Failed to fetch active session:", err);
            });
        }

        // 세션 종료 이벤트
        if (type === "session-ended" && data.groupId === Number(groupId)) {
          setActiveSession(null);
        }
      } catch (error) {
        console.error("[GroupDetailPage] Custom event handling failed:", error);
      }
    };

    window.addEventListener('sse-custom-event', handleCustomEvent);

    return () => {
      window.removeEventListener('sse-custom-event', handleCustomEvent);
    };
  }, [user, groupId]);

  const members = group?.members || [];
  const isMember = isLoggedIn && user && members.some((member) =>
    member.id === String(user.id) || member.id === String(user.id)
  );
  const isLeader = isLoggedIn && user && group?.createdById === user.id;

  // 삭제 핸들러
  const handleDeleteGroup = async () => {
    if (!group) return;
    const confirmed = window.confirm(`'${group.title}' 그룹을 삭제할까요? 되돌릴 수 없습니다.`);
    if (!confirmed) return;

    try {
      await groupService.deleteGroup(group.id);
      alert("그룹이 삭제되었습니다.");
      navigateTo("mypage"); // MyPage로 이동하여 삭제된 그룹이 "종료" 탭에 표시되도록
    } catch (error) {
      console.error("Failed to delete group: ", error);
      alert("그룹 삭제에 실패했습니다.");
    }
  };

  const handleGenerateTopics = async () => {
    if (!group) return;
    if (confirm("AI 스터디 주제/질문을 생성하시겠습니까?\n직무 태그를 기반으로 면접 질문이 생성됩니다.")) {
      setIsGenerating(true);
      setTopicGenerated(false);
      setQuestionGenerated(false);
      try {
        await Promise.all([
          aiService.generateTopics(Number(group.id)),
          aiService.generateQuestions(Number(group.id))
        ]);
        alert("AI 주제/질문 생성 요청이 접수되었습니다.\n잠시 후 주제가 업데이트됩니다.");
      } catch (error) {
        console.error("Failed to generate topics:", error);
        alert("주제/질문 생성 요청에 실패했습니다.");
        setIsGenerating(false);
      }
    }
  };

  const handleStartSession = async () => {
    if (!group) return;

    // 1. 이미 활성 세션이 있는 경우 바로 참여
    if (activeSession) {
      navigate(`/interview/${group.id}/room?sessionId=${activeSession.sessionId}`);
      return;
    }

    // 2. 새 세션 시작
    if (confirm("새로운 화상 스터디를 시작하시겠습니까?")) {
      try {
        const response = await sessionService.startSession(Number(group.id));
        toast.success("세션이 시작되었습니다.");
        navigate(`/interview/${group.id}/room?sessionId=${response.sessionId}`);
      } catch (error: any) {
        console.error("Failed to start session:", error);
        toast.error("세션 시작에 실패했습니다: " + (error.message || "알 수 없는 오류"));
      }
    }
  };

  const handleJoinGroup = async () => {
    if (!group) return;
    if (confirm(`'${group.title}' 그룹에 참여하시겠습니까?`)) {
      setIsLoading(true);
      try {
        await groupService.joinGroup(group.id);
        await loadGroupDetail();
        alert("그룹에 참여하였습니다.");
      } catch (error) {
        alert("그룹 참여에 실패했습니다: " + (error as Error).message);
        setIsLoading(false);
      }
    }
  };

  const handleLeaveGroup = async () => {
    if (!group || !user) return;

    const currentUserMember = members.find(
      (m) => m.id === String(user.id) || m.id === String(user.id)
    );

    if (currentUserMember?.role === "leader") {
      alert("그룹장은 탈퇴할 수 없습니다.\n그룹을 삭제하거나 리더를 위임해주세요.");
      return;
    }

    const confirmed = window.confirm(
      "정말 이 그룹에서 탈퇴하시겠습니까?\n탈퇴 후에는 그룹 정보에 접근할 수 없습니다."
    );

    if (!confirmed) return;

    setIsLoading(true);
    try {
      await groupService.leaveGroup(group.id);
      alert("그룹에서 탈퇴했습니다.");
      navigateTo("lobby");
    } catch (error: any) {
      console.error("Failed to leave group:", error);
      if (error.message?.includes('리더') || error.message?.includes('그룹장')) {
        alert("그룹장은 탈퇴할 수 없습니다. 그룹을 삭제해주세요.");
      } else {
        alert("그룹 탈퇴 중 오류가 발생했습니다.");
      }
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col">
        <Header />
        <div className="flex-1 flex justify-center items-center">
          <Loader2 className="h-12 w-12 animate-spin text-blue-500" />
        </div>
        <Footer />
      </div>
    );
  }

  if (!group) return null;

  // 1. 비회원 접근 제한 UI (디자인 통일성 적용)
  if (!isMember) {
    return (
      <div className="min-h-screen bg-gray-50/50 flex flex-col">
        <Header />
        <main className="flex-1">
          {/* max-w-6xl 적용 */}
          <div className="max-w-6xl mx-auto px-6 py-10">
            <Button variant="ghost" className="gap-2 mb-8 font-bold text-gray-600" onClick={() => navigateTo("lobby")}>
              <ArrowLeft className="size-4" />
              로비로 돌아가기
            </Button>

            <div className="max-w-2xl mx-auto">
              <Card className="p-16 text-center border-none shadow-sm ring-1 ring-gray-200/60 bg-white rounded-[32px]">
                <div className="flex justify-center mb-8">
                  <div className="size-24 rounded-full bg-gray-50 flex items-center justify-center ring-1 ring-gray-100">
                    <Lock className="size-10 text-gray-400" />
                  </div>
                </div>
                <h1 className="text-3xl font-black text-gray-900 mb-4 tracking-tight">비공개 그룹입니다</h1>
                <p className="text-gray-500 mb-10 text-lg leading-relaxed font-medium">
                  이 스터디 그룹의 멤버만 상세 정보를 확인할 수 있습니다.<br />
                  지금 바로 참여하여 함께 면접을 준비해보세요!
                </p>
                {isLoggedIn ? (
                  <Button size="lg" className="gap-2 w-full max-w-xs h-14 rounded-2xl font-bold shadow-lg shadow-blue-100 transition-transform active:scale-95" onClick={handleJoinGroup}>
                    <LogIn className="size-5" />
                    그룹 참여하기
                  </Button>
                ) : (
                  <Button size="lg" className="gap-2 w-full max-w-xs h-14 rounded-2xl font-bold shadow-lg shadow-blue-100 transition-transform active:scale-95" onClick={() => setIsLoginDialogOpen(true)}>
                    <LogIn className="size-5" />
                    로그인하고 참여하기
                  </Button>
                )}
              </Card>
            </div>
          </div>
        </main>
        <Footer />
        <LoginDialog open={isLoginDialogOpen} onOpenChange={setIsLoginDialogOpen} />
      </div>
    );
  }

  // 2. 회원 전용 상세 정보 UI (디자인 통일성 적용)
  return (
    <div className="min-h-screen bg-gray-50/50 flex flex-col">
      <Header />

      <main className="flex-1">
        {/* 상단 타이틀 영역: 배경색은 유지, 콘텐츠는 max-w-6xl */}
        <div className="bg-white border-b shadow-sm">
          <div className="max-w-6xl mx-auto px-6 py-10 md:py-12">
            <Button variant="ghost" className="gap-2 mb-6 font-bold text-gray-500 hover:text-gray-900 transition-colors" onClick={() => navigateTo("lobby")}>
              <ArrowLeft className="size-4" />
              로비로 돌아가기
            </Button>

            <div className="flex flex-col lg:flex-row gap-8 items-start lg:items-center justify-between">
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-3 mb-4">
                  <h1 className="text-3xl md:text-4xl font-black text-gray-900 tracking-tight">{group.title}</h1>
                  {activeSession && (
                    <Badge className="bg-red-500 text-white border-none gap-1.5 px-3 py-1.5 font-bold rounded-lg animate-pulse">
                      Live
                    </Badge>
                  )}
                </div>
                <p className="text-gray-600 text-lg mb-6 leading-relaxed font-medium line-clamp-2 max-w-3xl">{group.description}</p>
                <div className="flex flex-wrap gap-2">
                  {group.categories.map((category) => (
                    <Badge key={category} variant="secondary" className="px-3 py-1 font-bold bg-blue-50 text-blue-600 border-none rounded-md">
                      {category}
                    </Badge>
                  ))}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row lg:flex-col gap-3 w-full sm:w-auto items-end">
                {activeSession ? (
                  <>
                    <Button size="lg" className="gap-2 bg-green-600 hover:bg-green-700 h-14 w-[200px] rounded-2xl font-bold shadow-lg shadow-green-100" onClick={handleStartSession}>
                      <Video className="size-5" />
                      화상 스터디 참여
                    </Button>
                    <div className="text-center text-sm text-gray-500 font-bold bg-green-50/50 h-10 px-6 rounded-xl border border-green-100 flex items-center justify-center">
                      <p>{activeSession.startTime ? (() => {
                        const dateStr = activeSession.startTime;
                        const normalizedDate = (dateStr && !dateStr.endsWith('Z')) ? `${dateStr}Z` : dateStr;
                        return new Date(normalizedDate).toLocaleTimeString();
                      })() : ''} · {activeSession.hostNickname}님</p>
                    </div>
                  </>
                ) : (
                  <>
                    <Button size="lg" className="gap-2 h-14 w-[200px] rounded-2xl font-bold shadow-lg shadow-blue-100 transition-transform active:scale-95" onClick={handleStartSession}>
                      <Video className="size-5" />
                      화상 스터디 시작
                    </Button>
                    {isMember && group.createdBy === user?.nickname && (
                      <Button 
                        size="lg" 
                        variant="outline" 
                        disabled={isGenerating}
                        className="gap-2 border-purple-200 text-purple-600 hover:bg-purple-50 h-14 w-[200px] rounded-2xl font-bold whitespace-nowrap transition-all disabled:opacity-50 disabled:cursor-not-allowed" 
                        onClick={handleGenerateTopics}
                      >
                        <Crown className="size-5" />
                        {isGenerating ? "생성 중입니다..." : "AI 주제/질문 생성 요청"}
                      </Button>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* 하단 상세 그리드 영역: max-w-6xl */}
        <div className="max-w-6xl mx-auto px-6 py-12">
          <div className="grid lg:grid-cols-12 gap-10">
            {/* 멤버 리스트 (8칸) */}
            <Card className="lg:col-span-8 p-8 border-none shadow-sm ring-1 ring-gray-100 bg-white rounded-[32px]">
              <div className="flex items-center justify-between mb-8">
                <div className="flex items-center gap-3">
                  <div className="bg-blue-50 p-2 rounded-xl">
                    <Users className="size-6 text-blue-600" />
                  </div>
                  <h3 className="font-black text-2xl text-gray-900 tracking-tight">멤버 ({members.length}/{group.maxMembers})</h3>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                {members.map((member) => (
                  <div key={member.id} className="flex items-center gap-4 p-4 rounded-2xl bg-gray-50/50 border border-gray-100 transition-all hover:bg-white group">
                    <Avatar className="size-12 ring-2 ring-white shadow-sm">
                      <AvatarFallback className="bg-white text-blue-600 font-bold border border-blue-100">{member.name.charAt(0)}</AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-bold text-gray-900 truncate">{member.name}</span>
                        {member.role === "leader" && <Crown className="size-4 text-yellow-500 fill-yellow-500" />}
                      </div>
                      <p className="text-xs text-gray-400 font-bold">{formatDate(member.joinedAt)} 가입</p>
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            {/* 그룹 메타 정보 (4칸) */}
            <div className="lg:col-span-4 space-y-6">
              <Card className="p-8 border-none shadow-sm ring-1 ring-gray-100 bg-white rounded-[32px]">
                <h3 className="font-black text-xl text-gray-900 mb-8 tracking-tight">그룹 상세 정보</h3>
                <div className="space-y-6">
                  <div className="flex items-start gap-4">
                    <div className="bg-gray-50 p-2.5 rounded-xl text-gray-400">
                      <User className="size-5" />
                    </div>
                    <div>
                      <p className="text-xs font-black text-gray-400 uppercase tracking-widest mb-1">그룹장</p>
                      <p className="font-bold text-gray-900 text-lg">{group.createdBy}</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-4">
                    <div className="bg-gray-50 p-2.5 rounded-xl text-gray-400">
                      <Clock className="size-5" />
                    </div>
                    <div>
                      <p className="text-xs font-black text-gray-400 uppercase tracking-widest mb-1">그룹 생성일</p>
                      <p className="font-bold text-gray-900 text-lg">{formatDate(group.createdAt)}</p>
                    </div>
                  </div>
                </div>

                <Separator className="my-8 opacity-60" />

                {/* 그룹 탈퇴 버튼 - 리더가 아닌 멤버만 표시 */}
                {isMember && group.createdBy !== user?.nickname && (
                  <Button variant="ghost" className="w-full gap-2 font-bold text-gray-400 hover:text-red-600 hover:bg-red-50 h-12 rounded-xl transition-colors" onClick={handleLeaveGroup}>
                    <LogOut className="size-4" />
                    그룹 나가기
                  </Button>
                )}

                {/* 그룹장 전용: 그룹 해체 등 추가 로직이 필요할 경우 여기에 버튼 배치 */}
                {isLeader && (
                  <Button
                    variant="ghost"
                    className="w-full h-12 rounded-xl font-bold bg-red-600 text-white shadow-md transition-all duration-200 hover:bg-red-700 active:translate-y-0 hover:text-white"
                    onClick={handleDeleteGroup}
                  >
                    그룹 삭제하기
                  </Button>
                )}
              </Card>
            </div>
          </div>

          {/* 그룹 메모 섹션 */}
          <div className="mt-10">
            <GroupNotes groupId={groupId!} />
          </div>
        </div>
      </main>

      {/* [변경 포인트] 최하단 푸터 추가 */}
      <Footer />
    </div>
  );
}
