import React, { createContext, useContext, useCallback, ReactNode, useEffect } from "react";
import { useNavigate, useLocation, useParams, matchPath } from "react-router-dom";

type Page = "home" | "lobby" | "group" | "mypage" | "signup" | "interview" | "generating" | "recruit-calendar" | "notifications" | "interview-prep" | "report";

interface NavigationContextType {
  currentPage: Page;
  navigateTo: (page: Page) => void;
  selectedGroupId: string | null;
  setSelectedGroupId: (id: string | null) => void;
  navigateToReport: (reportId: string | number) => void;
}

const NavigationContext = createContext<NavigationContextType | undefined>(undefined);

export function NavigationProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  // 1. URL로부터 현재 ID들을 추출 (useState를 대체)
  // /groups/:id, /interview/:id/prep 등 다양한 경로에서 id 추출
  const getSelectedGroupId = (): string | null => {
    const path = location.pathname;
    // 경로 패턴 매칭을 통해 ID 추출
    const groupMatch = matchPath({ path: "/groups/:id" }, path);
    const interviewMatch = matchPath({ path: "/interview/:id/*" }, path);

    return groupMatch?.params.id || interviewMatch?.params.id || null;
  };

  const selectedGroupId = getSelectedGroupId();

  // 2. URL 경로를 기반으로 currentPage 결정 (실시간 계산)
  const getCurrentPage = (): Page => {
    const path = location.pathname;
    if (path === "/") return "home";
    if (path.startsWith("/lobby")) return "lobby";
    if (path.startsWith("/groups")) return "group";
    if (path.startsWith("/mypage")) return "mypage";
    if (path.startsWith("/signup")) return "signup";
    if (path.includes("/prep")) return "interview-prep";
    if (path.includes("/room")) return "interview";
    if (path.includes("/generating")) return "generating";
    if (path.startsWith("/reports")) return "report";
    if (path.startsWith("/calendar")) return "recruit-calendar";
    return "home";
  };

  // 3. 기존 인터페이스 유지: navigateTo
  const navigateTo = useCallback((page: Page) => {
    // window.scrollTo(0, 0);
    switch (page) {
      case "home": navigate("/"); break;
      case "lobby": navigate("/lobby"); break;
      case "signup": navigate("/signup"); break;
      case "mypage": navigate("/mypage"); break;
      case "recruit-calendar": navigate("/calendar"); break;
      case "group": navigate("/lobby"); break; // 상세는 ID가 필요하므로 로비로 대응
      default: navigate("/");
    }
  }, [navigate]);

  // 4. 기존 인터페이스 유지: setSelectedGroupId
  // 이제 메모리에 저장하는 대신, 해당 ID의 URL로 이동시켜버립니다.
  const setSelectedGroupId = useCallback((id: string | null) => {
    if (id) {
      navigate(`/groups/${id}`);
    }
  }, [navigate]);

  // 5. Navigate to Report Detail
  const navigateToReport = useCallback((reportId: string | number) => {
    navigate(`/reports/${reportId}`);
  }, [navigate]);

  return (
    <NavigationContext.Provider
      value={{
        currentPage: getCurrentPage(),
        navigateTo,
        selectedGroupId,
        setSelectedGroupId,
        navigateToReport
      }}
    >
      {children}
    </NavigationContext.Provider>
  );
}

export function useNavigation() {
  const context = useContext(NavigationContext);
  if (!context) {
    throw new Error("useNavigation must be used within a NavigationProvider");
  }
  return context;
}
