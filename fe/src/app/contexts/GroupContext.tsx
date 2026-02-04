import { createContext, useContext, useState, useEffect, ReactNode, useCallback } from "react";
import { Group } from "@/types/api";
import { groupService } from "@/services/groupService";

interface GroupContextType {
  groups: Group[];
  isLoading: boolean;
  addGroup: (group: Group) => void;
  getGroup: (id: string) => Group | undefined;
  refreshGroups: () => Promise<void>;
}

const GroupContext = createContext<GroupContextType | undefined>(undefined);

/**
 * Provider component for group data.
 * Fetches and manages the list of study groups.
 * 
 * @example
 * <GroupProvider>
 *   <App />
 * </GroupProvider>
 */
export function GroupProvider({ children }: { children: ReactNode }) {
  const [groups, setGroups] = useState<Group[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const loadGroups = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await groupService.getGroups();
      setGroups(data);
    } catch (error) {
      console.error("Failed to load groups:", error);
      // 에러 발생 시에도 빈 배열로 설정하여 UI가 표시되도록 함
      setGroups([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadGroups();
  }, [loadGroups]);

  const addGroup = useCallback((group: Group) => {
    setGroups((prev) => [group, ...prev]);
  }, []);

  const getGroup = useCallback((id: string) => {
    return groups.find(g => g.id === id);
  }, [groups]);

  const refreshGroups = useCallback(async () => {
    await loadGroups();
  }, [loadGroups]);

  return (
    <GroupContext.Provider value={{ groups, isLoading, addGroup, getGroup, refreshGroups }}>
      {children}
    </GroupContext.Provider>
  );
}

/**
 * Hook to access group data.
 * Must be used within a `GroupProvider`.
 * 
 * @returns Group context value including list of groups and helper methods.
 */
export function useGroups() {
  const context = useContext(GroupContext);
  if (context === undefined) {
    console.warn("useGroups is being used outside of GroupProvider. Using default values.");
    return {
      groups: [],
      isLoading: false,
      addGroup: () => { },
      getGroup: (_id: string) => undefined,
      refreshGroups: async () => { },
    };
  }
  return context;
}
