import React, { createContext, useContext, useState, ReactNode, useCallback, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";

// 기존 타입 유지
type Page = "home" | "lobby" | "group" | "mypage" | "signup" | "interview" | "generating" | "recruit-calendar" | "notifications" | "interview-prep" | "report";

interface NavigationContextType {
  currentPage: Page;
  navigateTo: (page: Page) => void;
  selectedGroupId: string | null;
  setSelectedGroupId: (id: string | null) => void;
}

const NavigationContext = createContext<NavigationContextType | undefined>(undefined);

export function NavigationProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const location = useLocation();
  
  // 1. 상태 관리 (기존 로직 유지)
  const [selectedGroupId, setSelectedGroupIdState] = useState<string | null>(null);

  // 2. URL 경로를 기반으로 currentPage 동기화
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

  // 3. navigateTo 실행 시 실제 URL 이동
  const navigateTo = useCallback((page: Page) => {
    window.scrollTo(0, 0);
    switch (page) {
      case "home": navigate("/"); break;
      case "lobby": navigate("/lobby"); break;
      case "signup": navigate("/signup"); break;
      case "mypage": navigate("/mypage"); break;
      case "recruit-calendar": navigate("/calendar"); break;
      case "group": 
        if (selectedGroupId) navigate(`/groups/${selectedGroupId}`);
        else navigate("/lobby");
        break;
      // 추가적인 페이지들도 필요시 케이스 추가
      default: navigate("/");
    }
  }, [navigate, selectedGroupId]);

  // 4. 그룹 ID 설정 시 URL 파라미터와 연동
  const setSelectedGroupId = useCallback((id: string | null) => {
    setSelectedGroupIdState(id);
    if (id) {
      // ID가 설정되면 해당 그룹 상세 페이지로 자동 이동하게 할 수도 있습니다.
      // navigate(`/groups/${id}`); 
    }
  }, []);

  return (
    <NavigationContext.Provider
      value={{ 
        currentPage: getCurrentPage(), 
        navigateTo, 
        selectedGroupId, 
        setSelectedGroupId 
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