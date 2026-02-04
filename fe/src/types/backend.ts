
export interface MyGroupResponse {
    groupId: number;
    groupName: string;
    description: string;
    tags: string[]; // jobTags or tags
    maxMembers: number;
    currentMemberCount: number;
    recruiting: boolean;
    leaderName: string; // or leaderNickname
    createdAt: string;
}

export interface GroupSummaryResponse {
    groupId: number;
    title: string;
    description: string;
    leaderName: string;
    currentMemberCount: number;
    maxMemberCount: number;
    recruiting: boolean;
    jobTags: string[];
}
