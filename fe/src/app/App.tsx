import { LobbyPage } from "@/app/components/LobbyPage";
import { GroupDetailPage } from "@/app/components/GroupDetailPage";
import { MyPage } from "@/app/components/MyPage";
import { InterviewRoomPage } from "@/app/components/InterviewRoomPage";
import { ReportGeneratingPage } from "@/app/components/ReportGeneratingPage";
import { SignupPage } from "@/app/components/SignupPage";
import { ReportDetailPage } from "@/app/components/ReportDetailPage";
import { RecruitCalendarPage } from "@/app/components/RecruitCalendarPage";
import { NavigationProvider, useNavigation } from "@/app/contexts/NavigationContext";
import { GroupProvider } from "@/app/contexts/GroupContext";
import { useState } from "react";
import { Header } from "@/app/components/Header";
import { HomeBanner } from "@/app/components/HomeBanner";
import { MyStudyCarousel } from "@/app/components/MyStudyCarousel";
import { StudyPreview } from "@/app/components/StudyPreview";
import { Footer } from "@/app/components/Footer";

function AppContent() {
  const { currentPage } = useNavigation();
  const [isLoggedIn, setIsLoggedIn] = useState(false); // 로그인하지 않은 상태로 시작

  if (currentPage === "lobby") {
    return <LobbyPage isLoggedIn={isLoggedIn} setIsLoggedIn={setIsLoggedIn} />;
  }

  if (currentPage === "group") {
    return <GroupDetailPage isLoggedIn={isLoggedIn} setIsLoggedIn={setIsLoggedIn} />;
  }

  if (currentPage === "mypage") {
    return <MyPage isLoggedIn={isLoggedIn} setIsLoggedIn={setIsLoggedIn} />;
  }

  if (currentPage === "interview") {
    return <InterviewRoomPage isLoggedIn={isLoggedIn} setIsLoggedIn={setIsLoggedIn} />;
  }

  if (currentPage === "generating") {
    return <ReportGeneratingPage isLoggedIn={isLoggedIn} setIsLoggedIn={setIsLoggedIn} />;
  }

  if (currentPage === "report") {
    return <ReportDetailPage isLoggedIn={isLoggedIn} setIsLoggedIn={setIsLoggedIn} />;
  }

  if (currentPage === "recruit-calendar") {
    return <RecruitCalendarPage isLoggedIn={isLoggedIn} setIsLoggedIn={setIsLoggedIn} />;
  }

  if (currentPage === "signup") {
    return <SignupPage />;
  }

  return (
    <div className="min-h-screen bg-white">
      <Header isLoggedIn={isLoggedIn} setIsLoggedIn={setIsLoggedIn} />
      <main>
        <HomeBanner />
        {isLoggedIn && <MyStudyCarousel />}
        <StudyPreview isLoggedIn={isLoggedIn} setIsLoggedIn={setIsLoggedIn} />
      </main>
      <Footer />
    </div>
  );
}

export default function App() {
  return (
    <GroupProvider>
      <NavigationProvider>
        <AppContent />
      </NavigationProvider>
    </GroupProvider>
  );
}