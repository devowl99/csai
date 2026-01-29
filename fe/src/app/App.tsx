import { Suspense, lazy } from "react";
import { NavigationProvider, useNavigation } from "@/app/contexts/NavigationContext";
import { GroupProvider } from "@/app/contexts/GroupContext";
import { AuthProvider, useAuth } from "@/app/contexts/AuthContext";
import { WebRTCProvider } from "@/app/contexts/WebRTCContext";
import { ChatProvider } from "@/app/contexts/ChatContext";
import { Header } from "@/app/components/Header";
import { HomeBanner } from "@/app/components/HomeBanner";
import { MyStudyCarousel } from "@/app/components/MyStudyCarousel";
import { StudyPreview } from "@/app/components/StudyPreview";
import { Footer } from "@/app/components/Footer";
import { Toaster } from "sonner";
import { ErrorBoundary } from "react-error-boundary";
import { GlobalErrorFallback } from "@/app/components/GlobalErrorFallback";
import { LoadingSpinner } from "@/app/components/ui/loading-spinner";

const LobbyPage = lazy(() => import("@/app/components/LobbyPage").then(module => ({ default: module.LobbyPage })));
const GroupDetailPage = lazy(() => import("@/app/components/GroupDetailPage").then(module => ({ default: module.GroupDetailPage })));
const MyPage = lazy(() => import("@/app/components/MyPage").then(module => ({ default: module.MyPage })));
const InterviewRoomPage = lazy(() => import("@/app/components/InterviewRoomPage").then(module => ({ default: module.InterviewRoomPage })));
const ReportGeneratingPage = lazy(() => import("@/app/components/ReportGeneratingPage").then(module => ({ default: module.ReportGeneratingPage })));
const SignupPage = lazy(() => import("@/app/components/SignupPage").then(module => ({ default: module.SignupPage })));
const ReportDetailPage = lazy(() => import("@/app/components/ReportDetailPage").then(module => ({ default: module.ReportDetailPage })));
const RecruitCalendarPage = lazy(() => import("@/app/components/RecruitCalendarPage").then(module => ({ default: module.RecruitCalendarPage })));
const InterviewPrepPage = lazy(() => import("@/app/components/InterviewPrepPage").then(module => ({ default: module.InterviewPrepPage })));

function AppContent() {
  const { currentPage } = useNavigation();
  const { isLoggedIn, isLoading } = useAuth();

  // 로딩 중일 때
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner className="size-10" />
      </div>
    );
  }

  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner className="size-10 text-primary" />
      </div>
    }>
      {currentPage === "lobby" && <LobbyPage />}
      {currentPage === "group" && <GroupDetailPage />}
      {currentPage === "mypage" && <MyPage />}
      {currentPage === "interview-prep" && <InterviewPrepPage />}
      {currentPage === "interview" && <InterviewRoomPage />}
      {currentPage === "generating" && <ReportGeneratingPage />}
      {currentPage === "report" && <ReportDetailPage />}
      {currentPage === "recruit-calendar" && <RecruitCalendarPage />}
      {currentPage === "signup" && <SignupPage />}
      {currentPage === "home" && (
        <div className="min-h-screen bg-white">
          <Header />
          <main>
            <HomeBanner />
            {isLoggedIn && <MyStudyCarousel />}
            <StudyPreview />
          </main>
          <Footer />
          <Toaster position="top-center" richColors />
        </div>
      )}
    </Suspense>
  );
}



export default function App() {
  return (
    <ErrorBoundary FallbackComponent={GlobalErrorFallback}>
      <AuthProvider>
        <WebRTCProvider>
          <ChatProvider>
            <GroupProvider>
              <NavigationProvider>
                <AppContent />
              </NavigationProvider>
            </GroupProvider>
          </ChatProvider>
        </WebRTCProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}