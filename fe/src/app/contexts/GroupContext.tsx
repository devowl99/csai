import { createContext, useContext, useState, ReactNode } from "react";

export interface Group {
  id: string;
  title: string;
  description: string;
  categories: string[];
  currentMembers: number;
  maxMembers: number;
  createdBy: string;
  createdAt: string;
  status: "recruiting" | "full" | "in-progress";
  hasActiveSession?: boolean;
  sessionStartedAt?: string;
  activeParticipants?: number;
}

export interface Member {
  id: string;
  name: string;
  role: "leader" | "member";
  joinedAt: string;
}

interface GroupContextType {
  groups: Group[];
  addGroup: (group: Group) => void;
  getGroup: (id: string) => Group | undefined;
  getGroupMembers: (groupId: string) => Member[];
}

const GroupContext = createContext<GroupContextType | undefined>(undefined);

// Mock data
const INITIAL_GROUPS: Group[] = [
  {
    id: "1",
    title: "네이버 백엔드 면접 스터디",
    description: "네이버 백엔드 개발자 직무를 준비하는 스터디입니다. Spring Boot, JPA, 알고리즘 중심으로 진행합니다.",
    categories: ["백엔드 개발"],
    currentMembers: 3,
    maxMembers: 4,
    createdBy: "김철수",
    createdAt: "2시간 전",
    status: "recruiting",
    hasActiveSession: true,
    sessionStartedAt: "14:30",
    activeParticipants: 2,
  },
  {
    id: "2",
    title: "카카오 프론트엔드 준비반",
    description: "React, TypeScript, 웹 성능 최적화를 중심으로 면접 준비를 합니다.",
    categories: ["프론트엔드 개발"],
    currentMembers: 3,
    maxMembers: 4,
    createdBy: "이영희",
    createdAt: "5시간 전",
    status: "recruiting",
    hasActiveSession: false,
  },
  {
    id: "3",
    title: "AI 엔지니어 모의 면접",
    description: "머신러닝, 딥러닝 알고리즘 및 실무 프로젝트 경험을 공유하고 면접 연습을 합니다.",
    categories: ["AI/ML 엔지니어", "데이터 엔지니어"],
    currentMembers: 4,
    maxMembers: 4,
    createdBy: "박민수",
    createdAt: "1일 전",
    status: "full",
    hasActiveSession: false,
  },
  {
    id: "4",
    title: "삼성전자 SW 직군 대비",
    description: "삼성전자 소프트웨어 직군 면접을 준비합니다. 자료구조, 알고리즘, CS 기본기 중심입니다.",
    categories: ["백엔드 개발", "프론트엔드 개발"],
    currentMembers: 3,
    maxMembers: 4,
    createdBy: "최지훈",
    createdAt: "3시간 전",
    status: "recruiting",
    hasActiveSession: false,
  },
  {
    id: "5",
    title: "DevOps 엔지니어 스터디",
    description: "쿠버네티스, Docker, CI/CD 파이프라인 등 DevOps 관련 면접 질문을 연습합니다.",
    categories: ["DevOps 엔지니어", "클라우드 엔지니어"],
    currentMembers: 2,
    maxMembers: 3,
    createdBy: "정수진",
    createdAt: "6시간 전",
    status: "recruiting",
    hasActiveSession: false,
  },
  {
    id: "6",
    title: "풀스택 개발자 모의 면접",
    description: "프론트엔드부터 백엔드, 인프라까지 전 영역을 다루는 풀스택 개발자 면접 준비 스터디입니다.",
    categories: ["풀스택 개발"],
    currentMembers: 1,
    maxMembers: 4,
    createdBy: "강민지",
    createdAt: "1시간 전",
    status: "recruiting",
    hasActiveSession: false,
  }
];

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
  const [groups, setGroups] = useState<Group[]>(INITIAL_GROUPS);
  const [membersData, setMembersData] = useState<Record<string, Member[]>>(MOCK_MEMBERS_DATA);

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
    <GroupContext.Provider value={{ groups, addGroup, getGroup, getGroupMembers }}>
      {children}
    </GroupContext.Provider>
  );
}

export function useGroups() {
  const context = useContext(GroupContext);
  if (context === undefined) {
    // Return default values when not in provider (e.g., during component preview)
    console.warn("useGroups is being used outside of GroupProvider. Using default values.");
    return {
      groups: INITIAL_GROUPS,
      addGroup: () => {},
      getGroup: (id: string) => INITIAL_GROUPS.find(g => g.id === id),
      getGroupMembers: (groupId: string) => MOCK_MEMBERS_DATA[groupId] || [],
    };
  }
  return context;
}