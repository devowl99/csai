import { Header } from "@/app/components/Header";
import { Footer } from "@/app/components/Footer";
import { RecruitCalendar } from "@/app/components/RecruitCalendar";
import { useNavigation } from "@/app/contexts/NavigationContext";
import { useEffect } from "react";

export function RecruitCalendarPage({ isLoggedIn, setIsLoggedIn }: { 
  isLoggedIn: boolean; 
  setIsLoggedIn: (value: boolean) => void;
}) {
  const { navigateTo } = useNavigation();

  // 로그인 체크 - 로그인하지 않은 경우 홈으로 리다이렉트
  useEffect(() => {
    if (!isLoggedIn) {
      alert("로그인이 필요합니다.");
      navigateTo("home");
    }
  }, [isLoggedIn, navigateTo]);

  return (
    <div className="min-h-screen bg-white">
      <Header isLoggedIn={isLoggedIn} setIsLoggedIn={setIsLoggedIn} />
      <main>
        <RecruitCalendar />
      </main>
      <Footer />
    </div>
  );
}