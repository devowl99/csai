import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { Group } from "@/types/api";
import { groupService } from "@/services/groupService";

interface GroupContextType {
  groups: Group[];
  isLoading: boolean;
  addGroup: (group: Group) => void;
  getGroup: (id: string) => Group | undefined;
}

const GroupContext = createContext<GroupContextType | undefined>(undefined);

// Current logged in user ID - in real app, this would come from auth context
export const CURRENT_USER_ID = "1";

export function GroupProvider({ children }: { children: ReactNode }) {
  const [groups, setGroups] = useState<Group[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const loadGroups = async () => {
      try {
        const data = await groupService.getGroups();
        setGroups(data);
      } catch (error) {
        console.error("Failed to load groups:", error);
      } finally {
        setIsLoading(false);
      }
    };

    loadGroups();
  }, []);

  const addGroup = (group: Group) => {
    setGroups([group, ...groups]);
  };

  const getGroup = (id: string) => {
    return groups.find(g => g.id === id);
  };

  return (
    <GroupContext.Provider value={{ groups, isLoading, addGroup, getGroup }}>
      {children}
    </GroupContext.Provider>
  );
}

export function useGroups() {
  const context = useContext(GroupContext);
  if (context === undefined) {
    console.warn("useGroups is being used outside of GroupProvider. Using default values.");
    return {
      groups: [],
      isLoading: false,
      addGroup: () => { },
      getGroup: (id: string) => undefined,
    };
  }
  return context;
}