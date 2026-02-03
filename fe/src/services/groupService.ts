import { apiPost, apiGet } from '@/lib/api';
import { CreateGroupRequest, CreateGroupResponse, Group, GroupDetail, GroupMember, GroupDetailResponse, ReportListResponse } from '@/types/api';
import { config } from '@/config';

// ============================================
// Mock 데이터 (테스트 및 로컬 개발용)
// ============================================

const MOCK_GROUPS: Group[] = [
    {
        id: "1",
        title: "네이버 백엔드 면접 스터디",
        description: "네이버 백엔드 개발자 직무를 준비하는 스터디입니다. Spring Boot, JPA, 알고리즘 중심으로 진행합니다.",
        categories: ["백엔드 개발"],
        currentMembers: 3,
        maxMembers: 4,
        createdBy: "김철수",
        createdAt: "2026-01-20",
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
        createdAt: "2026-01-21",
        status: "recruiting",
        hasActiveSession: false,
    }
];

const MOCK_MEMBERS_DATA: Record<string, GroupMember[]> = {
    "1": [
        { id: "1", name: "김철수", role: "leader", joinedAt: "2026-01-20" },
        { id: "2", name: "이영희", role: "member", joinedAt: "2026-01-21" },
    ],
};

export const groupService = {
    /**
     * 그룹 생성
     */
    async createGroup(data: CreateGroupRequest): Promise<CreateGroupResponse> {
        return apiPost<CreateGroupResponse>('/api/groups', data);
    },

    /**
     * 전체 그룹 목록 조회
     */
    async getGroups(): Promise<Group[]> {
        if (config.features.useMockData) {
            return new Promise((resolve) => {
                setTimeout(() => resolve(MOCK_GROUPS), 500);
            });
        }

        const response = await apiGet<Group[] | { content: Group[] }>('/api/groups');

        if (response && 'content' in response && Array.isArray(response.content)) {
            return response.content;
        }

        return Array.isArray(response) ? response : [];
    },

    /**
     * 그룹 상세 조회 (튕김 현상 방지를 위해 ID 매핑 강화)
     * GET /api/groups/{groupId}
     */
    async getGroupDetail(id: string): Promise<GroupDetail> {
        const response = await apiGet<GroupDetailResponse>(`/api/groups/${id}`);

        // 프론트엔드 UI 모델로 변환
        return {
            id: String(response.groupId),
            title: response.title,
            description: response.description,
            categories: response.jobTags || [],
            currentMembers: response.currentMemberCount,
            maxMembers: response.maxMembers,
            createdBy: response.leader.nickname,
            createdAt: response.createdAt,
            status: response.recruiting ? "recruiting" : "full",
            hasActiveSession: false,

            // 멤버 리스트의 userId를 id로 매핑 (GroupDetailPage 권한 체크용)
            members: response.members.map(m => ({
                id: String(m.userId),
                name: m.nickname,
                role: m.role.toLowerCase() as "leader" | "member",
                joinedAt: m.joinedAt
            })),
        };
    },

    /**
     * 그룹 참가 요청
     */
    async joinGroup(groupId: string): Promise<void> {
        if (config.features.useMockData) {
            return new Promise((resolve) => setTimeout(resolve, 500));
        }
        return apiPost<void>(`/api/groups/${groupId}/join`);
    },

    /**
     * 그룹 탈퇴
     */
    async leaveGroup(groupId: string): Promise<void> {
        if (config.features.useMockData) {
            return new Promise((resolve) => setTimeout(resolve, 500));
        }
        return apiPost<void>(`/api/groups/${groupId}/leave`);
    },

    /**
     * 그룹 미리보기 (메인 페이지용)
     */
    async getGroupPreview(): Promise<Group[]> {
        if (config.features.useMockData) {
            return new Promise((resolve) => resolve(MOCK_GROUPS.slice(0, 6)));
        }
        const response = await apiGet<Group[]>('/api/groups/preview');
        return Array.isArray(response) ? response : [];
    },

    /**
     * 그룹 삭제 (리더 전용)
     */
    async deleteGroup(groupId: string): Promise<void> {
        if (config.features.useMockData) {
            return new Promise((resolve) => setTimeout(resolve, 500));
        }
        return apiPost<void>(`/api/groups/${groupId}`, undefined, { method: 'DELETE' });
    },

    /**
     * 그룹 AI 분석 보고서 목록 조회
     */
    async getGroupReports(groupId: string, page: number = 0, size: number = 10): Promise<{ reports: any[], totalCount: number }> {
        if (config.features.useMockData) {
            return Promise.resolve({ reports: [], totalCount: 0 });
        }
        const response = await apiGet<ReportListResponse>(`/api/groups/${groupId}/reports?page=${page}&size=${size}`);
        return {
            reports: response.content.map(r => ({
                id: String(r.reportId),
                title: r.title,
                sessionDate: new Date(r.date).toLocaleString('ko-KR'),
                duration: `${r.durationMinutes}분`
            })),
            totalCount: response.totalElements
        };
    },

    /**
     * 가입 신청 승인
     */
    async approveJoinRequest(requestId: number, groupId: number): Promise<void> {
        return apiPost<void>(`/api/groups/${groupId}/requests/${requestId}/approve`, {}, { method: 'PATCH' });
    },

    /**
     * 가입 신청 거절
     */
    async rejectJoinRequest(requestId: number, groupId: number): Promise<void> {
        return apiPost<void>(`/api/groups/${groupId}/requests/${requestId}/reject`, {}, { method: 'PATCH' });
    },

    /**
     * [중요] 내가 참여한 그룹 목록 조회 (Swagger MyGroupResponse 매핑)
     * GET /api/users/me/groups
     */
    async getUserGroups(): Promise<Group[]> {
        if (config.features.useMockData) {
            return new Promise((resolve) => {
                setTimeout(() => resolve(MOCK_GROUPS), 500);
            });
        }

        // 실제 API 호출
        const response = await apiGet<any[]>('/api/users/me/groups');

        // Swagger 응답(MyGroupResponse)을 프론트엔드 Group 모델로 누락 없이 매핑
        return response.map(item => ({
            id: String(item.groupId),          // groupId -> id
            title: item.groupName,             // groupName -> title
            description: item.description || "",
            categories: item.tags || [],       // tags -> categories
            currentMembers: item.currentMemberCount,
            maxMembers: item.maxMembers,
            createdBy: item.leaderName,        // leaderName -> createdBy
            createdAt: item.createdAt,
            status: item.recruiting ? "recruiting" : "full",
            hasActiveSession: false
        }));
    }
};