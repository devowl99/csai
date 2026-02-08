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
  const { navigateTo } = useNavigation();

  const handleLogoClick = () => {
    // 홈으로 이동하면서 페이지를 아예 새로 고칩니다.
    window.location.assign("/"); 
  };

  const handleLogout = async () => {
    if (confirm("로그아웃 하시겠습니까?")) {
      await logout();
      navigateTo("home");
    }
  };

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
        {/* [변경 포인트] max-w-6xl로 너비를 확장하여 여유를 적절히 줄였습니다. */}
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between relative">
          <button
            onClick={handleLogoClick}
            className="flex items-center gap-3 hover:opacity-80 transition-opacity cursor-pointer"
          >
            <Logo className="h-10 w-auto" />
          </button>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-12 md:absolute md:left-1/2 md:top-1/2 md:-translate-x-1/2 md:-translate-y-1/2">
            <button
              onClick={() => navigateTo("home")}
              className="text-gray-600 hover:text-gray-900 transition-colors font-bold text-[15px] cursor-pointer"
            >
              홈
            </button>
            <button
              onClick={() => navigateTo("lobby")}
              className="text-gray-600 hover:text-gray-900 transition-colors font-bold text-[15px] cursor-pointer"
            >
              스터디 찾기
            </button>
            <button
              onClick={handleRecruitCalendarClick}
              className="text-gray-600 hover:text-gray-900 transition-colors font-bold text-[15px] cursor-pointer"
            >
              채용달력
            </button>
            <button
              onClick={handleMyPageClick}
              className="text-gray-600 hover:text-gray-900 transition-colors font-bold text-[15px] cursor-pointer"
            >
              마이페이지
            </button>
          </nav>

          {/* Mobile Menu & Right Actions */}
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-3">
              {isLoggedIn && (
                <>
                  <NotificationDropdown />
                  <span className="text-sm text-gray-700 hidden lg:inline-block font-semibold mr-3">
                    {user?.nickname || user?.email}님
                  </span>
                  <Button variant="outline" size="sm" className="gap-2 border-gray-300 font-medium cursor-pointer" onClick={handleLogout}>
                    <LogOut className="size-4" />
                    로그아웃
                  </Button>
                </>
              )}

              {!isLoggedIn && (
                <Button size="sm" className="gap-2 px-6 rounded-full font-bold cursor-pointer" onClick={handleLoginClick}>
                  <LogIn className="size-4" />
                  로그인
                </Button>
              )}
            </div>

            {/* Mobile Toggle */}
            <div className="md:hidden">
              <Sheet>
                <SheetTrigger asChild>
                  <Button variant="ghost" size="icon" className="text-gray-600">
                    <Menu className="size-6" />
                  </Button>
                </SheetTrigger>
                <SheetContent side="right" className="w-[300px]">
                  <SheetHeader className="text-left mb-6 border-b pb-4">
                    <SheetTitle>메뉴</SheetTitle>
                  </SheetHeader>
                  <div className="flex flex-col gap-2">
                    <button onClick={() => { navigateTo("home"); }} className="text-left text-lg font-bold p-4 hover:bg-gray-50 rounded-xl transition-colors">홈</button>
                    <button onClick={() => { navigateTo("lobby"); }} className="text-left text-lg font-bold p-4 hover:bg-gray-50 rounded-xl transition-colors">스터디 찾기</button>
                    <button onClick={handleRecruitCalendarClick} className="text-left text-lg font-bold p-4 hover:bg-gray-50 rounded-xl transition-colors">채용달력</button>
                    <button onClick={handleMyPageClick} className="text-left text-lg font-bold p-4 hover:bg-gray-50 rounded-xl transition-colors">마이페이지</button>
                  </div>
                </SheetContent>
              </Sheet>
            </div>
          </div>
        </div>
      </header>

      <LoginDialog 
        open={isLoginOpen} 
        onOpenChange={setIsLoginOpen} 
      />
    </>
  );
}
