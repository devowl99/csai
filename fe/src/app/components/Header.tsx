import { useState } from "react";
import { Button } from "@/app/components/ui/button";
import { LogIn, LogOut } from "lucide-react";
import { LoginDialog } from "@/app/components/LoginDialog";
import { NotificationDropdown } from "@/app/components/NotificationDropdown";
import { useNavigation } from "@/app/contexts/NavigationContext";
import { Logo } from "@/app/components/Logo";

export function Header({ isLoggedIn, setIsLoggedIn, onLoginOpen }: { 
  isLoggedIn: boolean; 
  setIsLoggedIn: (value: boolean) => void;
  onLoginOpen?: () => void;
}) {
  const [isLoginOpen, setIsLoginOpen] = useState(false);
  const { navigateTo } = useNavigation();

  const handleLogin = () => {
    setIsLoggedIn(true);
  };

  const handleLogout = () => {
    if (confirm("로그아웃 하시겠습니까?")) {
      setIsLoggedIn(false);
      navigateTo("home");
    }
  };

  const handleSignupClick = () => {
    navigateTo("signup");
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

          <div className="flex items-center gap-3">
            {isLoggedIn && (
              <>
                <NotificationDropdown />
                <Button 
                  variant="outline" 
                  className="gap-2" 
                  onClick={handleLogout}
                >
                  <LogOut className="size-4" />
                  로그아웃
                </Button>
              </>
            )}
            
            {!isLoggedIn && (
              <Button className="gap-2" onClick={() => {
                setIsLoginOpen(true);
                if (onLoginOpen) onLoginOpen();
              }}>
                <LogIn className="size-4" />
                로그인
              </Button>
            )}
          </div>
        </div>
      </header>

      <LoginDialog open={isLoginOpen} onOpenChange={setIsLoginOpen} onLogin={handleLogin} onSignupClick={handleSignupClick} />
    </>
  );
}