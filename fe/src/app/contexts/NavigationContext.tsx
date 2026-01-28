import { createContext, useContext, useState, ReactNode } from "react";

type Page = "home" | "lobby" | "group" | "mypage" | "signup" | "interview" | "generating" | "recruit-calendar" | "notifications";

interface NavigationContextType {
  currentPage: Page;
  navigateTo: (page: Page) => void;
  selectedGroupId: string | null;
  setSelectedGroupId: (id: string | null) => void;
}

const NavigationContext = createContext<NavigationContextType | undefined>(undefined);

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

export function useNavigation() {
  const context = useContext(NavigationContext);
  if (!context) {
    throw new Error("useNavigation must be used within a NavigationProvider");
  }
  return context;
}