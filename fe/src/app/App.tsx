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
import { NotificationProvider } from "@/app/contexts/NotificationContext";

// Lazy Loading 컴포넌트 정의 (SignupPage 제거)
const LobbyPage = lazy(() => import("@/app/components/LobbyPage").then(module => ({ default: module.LobbyPage })));
const GroupDetailPage = lazy(() => import("@/app/components/GroupDetailPage").then(module => ({ default: module.GroupDetailPage })));
const MyPage = lazy(() => import("@/app/components/MyPage").then(module => ({ default: module.MyPage })));
const InterviewRoomPage = lazy(() => import("@/app/components/InterviewRoomPage").then(module => ({ default: module.InterviewRoomPage })));
const ReportGeneratingPage = lazy(() => import("@/app/components/ReportGeneratingPage").then(module => ({ default: module.ReportGeneratingPage })));
const ReportDetailPage = lazy(() => import("@/app/components/ReportDetailPage").then(module => ({ default: module.ReportDetailPage })));
const RecruitCalendarPage = lazy(() => import("@/app/components/RecruitCalendarPage").then(module => ({ default: module.RecruitCalendarPage })));
const InterviewPrepPage = lazy(() => import("@/app/components/InterviewPrepPage").then(module => ({ default: module.InterviewPrepPage })));

/**
 * [PrivateRoute] 
 * 로그인이 필요한 페이지를 감싸는 컴포넌트
 */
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

// [수정] PublicRoute는 더 이상 사용되지 않으므로 제거 가능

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
        {/* === 누구나 접근 가능한 페이지 === */}
        <Route path="/" element={
          <div className="min-h-screen bg-white">
            <Header />
            <main>
              <HomeBanner />
              {isLoggedIn && <MyStudyCarousel />}
              <StudyPreview />
            </main>
            <Footer />
          </div>
        } />
        <Route path="/lobby" element={<LobbyPage />} />
        <Route path="/calendar" element={<RecruitCalendarPage />} />
        <Route path="/groups/:groupId" element={<GroupDetailPage />} />

        {/* === 로그인 한 사람만 접근 가능한 페이지 (Protected) === */}
        <Route path="/mypage" element={<PrivateRoute><MyPage /></PrivateRoute>} />
        <Route path="/interview/:groupId/prep" element={<PrivateRoute><InterviewPrepPage /></PrivateRoute>} />
        <Route path="/interview/:groupId/room" element={<PrivateRoute><InterviewRoomPage /></PrivateRoute>} />
        <Route path="/reports/:reportId/generating" element={<PrivateRoute><ReportGeneratingPage /></PrivateRoute>} />
        <Route path="/reports/:reportId" element={<PrivateRoute><ReportDetailPage /></PrivateRoute>} />

        {/* [삭제됨] /signup 라우트가 제거되었습니다. 
            이제 모든 회원가입은 Header의 로그인 팝업 내에서 처리됩니다. */}

        {/* 정의되지 않은 모든 경로는 홈으로 리다이렉트 */}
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
          <ChatProvider>
            <WebRTCProvider>
              <GroupProvider>
                <NavigationProvider>
                  <NotificationProvider>
                    <AppContent />
                    <Toaster position="top-center" richColors />
                  </NotificationProvider>
                </NavigationProvider>
              </GroupProvider>
            </WebRTCProvider>
          </ChatProvider>
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}