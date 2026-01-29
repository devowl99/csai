import { createContext, useContext, useState, ReactNode } from "react";

type Page = "home" | "lobby" | "group" | "mypage" | "signup" | "interview" | "generating" | "recruit-calendar" | "notifications" | "interview-prep" | "report";

interface NavigationContextType {
  currentPage: Page;
  navigateTo: (page: Page) => void;
  selectedGroupId: string | null;
  setSelectedGroupId: (id: string | null) => void;
}

const NavigationContext = createContext<NavigationContextType | undefined>(undefined);

/**
 * 페이지 네비게이션을 관리하는 Provider 컴포넌트
 * 현재 페이지 상태와 그룹 ID를 전역으로 관리
 * 
 * @example
 * <NavigationProvider>
 *   <App />
 * </NavigationProvider>
 */
export function NavigationProvider({ children }: { children: ReactNode }) {
  const [currentPage, setCurrentPage] = useState<Page>("home");
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);

  const navigateTo = (page: Page) => {
    setCurrentPage(page);
    // Scroll to top on navigation
    window.scrollTo(0, 0);
  };

  return (
    <NavigationContext.Provider
      value={{ currentPage, navigateTo, selectedGroupId, setSelectedGroupId }}
    >
      {children}
    </NavigationContext.Provider>
  );
}

/**
 * 페이지 네비게이션 Hook
 * NavigationProvider 내에서만 사용 가능
 * 
 * @returns 현재 페이지, 네비게이션 함수, 선택된 그룹 ID
 * @throws Error - Provider 외부에서 사용 시
 */
export function useNavigation() {
  const context = useContext(NavigationContext);
  if (!context) {
    throw new Error("useNavigation must be used within a NavigationProvider");
  }
  return context;
}