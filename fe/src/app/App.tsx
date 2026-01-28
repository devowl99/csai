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
import { AuthProvider, useAuth } from "@/app/contexts/AuthContext";
import { WebRTCProvider } from "@/app/contexts/WebRTCContext";
import { Header } from "@/app/components/Header";
import { HomeBanner } from "@/app/components/HomeBanner";
import { MyStudyCarousel } from "@/app/components/MyStudyCarousel";
import { StudyPreview } from "@/app/components/StudyPreview";
import { Footer } from "@/app/components/Footer";

import { InterviewPrepPage } from "@/app/components/InterviewPrepPage";

function AppContent() {
  const { currentPage } = useNavigation();
  const { isLoggedIn, isLoading } = useAuth();

  // 로딩 중일 때
  if (isLoading) {
    return <div className="min-h-screen flex items-center justify-center">로딩 중...</div>;
  }

  if (currentPage === "lobby") {
    return <LobbyPage />;
  }

  if (currentPage === "group") {
    return <GroupDetailPage />;
  }

  if (currentPage === "mypage") {
    return <MyPage />;
  }

  if (currentPage === "interview-prep") {
    return <InterviewPrepPage />;
  }

  if (currentPage === "interview") {
    return <InterviewRoomPage />;
  }

  if (currentPage === "generating") {
    return <ReportGeneratingPage />;
  }

  if (currentPage === "report") {
    return <ReportDetailPage />;
  }

  if (currentPage === "recruit-calendar") {
    return <RecruitCalendarPage />;
  }

  if (currentPage === "signup") {
    return <SignupPage />;
  }

  return (
    <div className="min-h-screen bg-white">
      <Header />
      <main>
        <HomeBanner />
        {isLoggedIn && <MyStudyCarousel />}
        <StudyPreview />
      </main>
      <Footer />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <WebRTCProvider>
        <GroupProvider>
          <NavigationProvider>
            <AppContent />
          </NavigationProvider>
        </GroupProvider>
      </WebRTCProvider>
    </AuthProvider>
  );
}