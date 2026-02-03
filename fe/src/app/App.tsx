import { Suspense, lazy } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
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
import { NavigationProvider } from "@/app/contexts/NavigationContext";

// Lazy Loading 컴포넌트 정의
const LobbyPage = lazy(() => import("@/app/components/LobbyPage").then(module => ({ default: module.LobbyPage })));
const GroupDetailPage = lazy(() => import("@/app/components/GroupDetailPage").then(module => ({ default: module.GroupDetailPage })));
const MyPage = lazy(() => import("@/app/components/MyPage").then(module => ({ default: module.MyPage })));
const InterviewRoomPage = lazy(() => import("@/app/components/InterviewRoomPage").then(module => ({ default: module.InterviewRoomPage })));
const ReportGeneratingPage = lazy(() => import("@/app/components/ReportGeneratingPage").then(module => ({ default: module.ReportGeneratingPage })));
const ReportDetailPage = lazy(() => import("@/app/components/ReportDetailPage").then(module => ({ default: module.ReportDetailPage })));
const RecruitCalendarPage = lazy(() => import("@/app/components/RecruitCalendarPage").then(module => ({ default: module.RecruitCalendarPage })));
const InterviewPrepPage = lazy(() => import("@/app/components/InterviewPrepPage").then(module => ({ default: module.InterviewPrepPage })));

function PrivateRoute({ children }: { children: React.ReactNode }) {
  const { isLoggedIn, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner className="size-10" />
      </div>
    );
  }

  if (!isLoggedIn) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}

function AppContent() {
  const { isLoggedIn, isLoading } = useAuth();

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
      <Routes>
        <Route path="/" element={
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
        } />
        <Route path="/lobby" element={<LobbyPage />} />
        <Route path="/calendar" element={<RecruitCalendarPage />} />
        
        {/* 그룹 상세 페이지 라우트: 이 경로와 GroupCard의 이동 경로가 일치해야 합니다. */}
        <Route path="/groups/:groupId" element={<GroupDetailPage />} />

        <Route path="/mypage" element={<PrivateRoute><MyPage /></PrivateRoute>} />
        <Route path="/interview/:groupId/prep" element={<PrivateRoute><InterviewPrepPage /></PrivateRoute>} />
        <Route path="/interview/:groupId/room" element={<PrivateRoute><InterviewRoomPage /></PrivateRoute>} />
        <Route path="/reports/:reportId/generating" element={<PrivateRoute><ReportGeneratingPage /></PrivateRoute>} />
        <Route path="/reports/:reportId" element={<PrivateRoute><ReportDetailPage /></PrivateRoute>} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}

export default function App() {
  return (
    <ErrorBoundary FallbackComponent={GlobalErrorFallback}>
      <BrowserRouter>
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
      </BrowserRouter>
    </ErrorBoundary>
  );
}