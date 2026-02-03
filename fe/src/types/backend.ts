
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
