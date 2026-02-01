import { useState } from "react";
import { useAuth } from "@/app/contexts/AuthContext";
import { Button } from "@/app/components/ui/button";
import { LogIn, LogOut, Menu } from "lucide-react";
import { LoginDialog } from "@/app/components/LoginDialog";
import { NotificationDropdown } from "@/app/components/NotificationDropdown";
import { useNavigation } from "@/app/contexts/NavigationContext";
import { Logo } from "@/app/components/Logo";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/app/components/ui/sheet";

export function Header() {
  const { isLoggedIn, user, logout } = useAuth();
  const [isLoginOpen, setIsLoginOpen] = useState(false);
  // 회원가입 전용 페이지로 가던 로직을 제거하기 위해 navigateTo는 유지하되 활용처를 조정합니다.
  const { navigateTo } = useNavigation();

  const handleLogout = async () => {
    if (confirm("로그아웃 하시겠습니까?")) {
      await logout();
      navigateTo("home");
    }
  };

  // [수정 포인트] 이제 회원가입 클릭 시 페이지 이동이 아닌 팝업을 엽니다.
  // 이 기능은 LoginDialog 내부에서 '회원가입' 텍스트를 눌러도 작동하지만, 
  // 헤더나 다른 곳에서 직접 띄워야 할 때를 위해 로직을 정립합니다.
  const handleLoginClick = () => {
    setIsLoginOpen(true);
  };

  const handleMyPageClick = () => {
    if (!isLoggedIn) {
      alert("로그인이 필요합니다.");
      setIsLoginOpen(true);
      return;
    }
    navigateTo("mypage");
  };

  const handleRecruitCalendarClick = () => {
    if (!isLoggedIn) {
      alert("로그인이 필요합니다.");
      setIsLoginOpen(true);
      return;
    }
    navigateTo("recruit-calendar");
  };

  return (
    <>
      <header className="border-b bg-white/80 backdrop-blur-sm sticky top-0 z-50">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <button
            onClick={() => navigateTo("home")}
            className="flex items-center gap-3 hover:opacity-80 transition-opacity"
          >
            <Logo className="h-10 w-auto" />
          </button>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-8">
            <button
              onClick={() => navigateTo("home")}
              className="text-gray-600 hover:text-gray-900 transition-colors font-medium"
            >
              홈
            </button>
            <button
              onClick={() => navigateTo("lobby")}
              className="text-gray-600 hover:text-gray-900 transition-colors font-medium"
            >
              스터디 찾기
            </button>
            <button
              onClick={handleRecruitCalendarClick}
              className="text-gray-600 hover:text-gray-900 transition-colors font-medium"
            >
              채용달력
            </button>
            <button
              onClick={handleMyPageClick}
              className="text-gray-600 hover:text-gray-900 transition-colors font-medium"
            >
              마이페이지
            </button>
          </nav>

          {/* Mobile Menu */}
          <div className="md:hidden">
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon">
                  <Menu className="size-6" />
                  <span className="sr-only">메뉴 열기</span>
                </Button>
              </SheetTrigger>
              <SheetContent side="right">
                <SheetHeader>
                  <SheetTitle>메뉴</SheetTitle>
                </SheetHeader>
                <div className="flex flex-col gap-4 mt-8">
                  <button onClick={() => navigateTo("home")} className="text-left text-lg font-medium p-2 hover:bg-gray-100 rounded-md">홈</button>
                  <button onClick={() => navigateTo("lobby")} className="text-left text-lg font-medium p-2 hover:bg-gray-100 rounded-md">스터디 찾기</button>
                  <button onClick={handleRecruitCalendarClick} className="text-left text-lg font-medium p-2 hover:bg-gray-100 rounded-md">채용달력</button>
                  <button onClick={handleMyPageClick} className="text-left text-lg font-medium p-2 hover:bg-gray-100 rounded-md">마이페이지</button>
                </div>
              </SheetContent>
            </Sheet>
          </div>

          <div className="flex items-center gap-3">
            {isLoggedIn && (
              <>
                <NotificationDropdown />
                <span className="text-sm text-gray-600 hidden sm:inline">
                  {user?.nickname || user?.email}님
                </span>
                <Button variant="outline" className="gap-2" onClick={handleLogout}>
                  <LogOut className="size-4" />
                  로그아웃
                </Button>
              </>
            )}

            {!isLoggedIn && (
              <Button className="gap-2" onClick={handleLoginClick}>
                <LogIn className="size-4" />
                로그인
              </Button>
            )}
          </div>
        </div>
      </header>

      {/* [중요] 이전에 만든 통합 LoginDialog를 호출합니다. 
          이제 이 다이얼로그 안에서 로그인과 회원가입이 모두 해결됩니다. 
      */}
      <LoginDialog 
        open={isLoginOpen} 
        onOpenChange={setIsLoginOpen} 
      />
    </>
  );
}