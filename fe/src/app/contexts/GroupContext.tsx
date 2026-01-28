import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { Group } from "@/types/api";
import { groupService } from "@/services/groupService";

export interface Member {
  id: string;
  name: string;
  role: "leader" | "member";
  joinedAt: string;
}

interface GroupContextType {
  groups: Group[];
  isLoading: boolean;
  addGroup: (group: Group) => void;
  getGroup: (id: string) => Group | undefined;
  getGroupMembers: (groupId: string) => Member[];
}

const GroupContext = createContext<GroupContextType | undefined>(undefined);

// Mock members data - in real app, this would come from API
const MOCK_MEMBERS_DATA: Record<string, Member[]> = {
  "1": [
    { id: "1", name: "김철수", role: "leader", joinedAt: "2026-01-20" },
    { id: "2", name: "이영희", role: "member", joinedAt: "2026-01-21" },
    { id: "3", name: "박민수", role: "member", joinedAt: "2026-01-21" },
    { id: "4", name: "최지훈", role: "member", joinedAt: "2026-01-21" },
  ],
};

// Current logged in user ID - in real app, this would come from auth context
export const CURRENT_USER_ID = "1";

export function GroupProvider({ children }: { children: ReactNode }) {
  const [groups, setGroups] = useState<Group[]>([]);
  const [membersData, setMembersData] = useState<Record<string, Member[]>>(MOCK_MEMBERS_DATA);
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

    // Add current user as group leader
    setMembersData({
      ...membersData,
      [group.id]: [
        {
          id: CURRENT_USER_ID,
          name: "나",
          role: "leader",
          joinedAt: new Date().toISOString().split('T')[0]
        }
      ]
    });
  };

  const getGroup = (id: string) => {
    return groups.find(g => g.id === id);
  };

  const getGroupMembers = (groupId: string): Member[] => {
    return membersData[groupId] || [];
  };

  return (
    <GroupContext.Provider value={{ groups, isLoading, addGroup, getGroup, getGroupMembers }}>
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
      getGroupMembers: (groupId: string) => MOCK_MEMBERS_DATA[groupId] || [],
    };
  }
  return context;
}