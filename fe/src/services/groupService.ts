import { apiPost, apiGet } from '@/lib/api';
import { CreateGroupRequest, CreateGroupResponse, Group, GroupDetail, GroupMember, GroupDetailResponse, ReportListResponse } from '@/types/api';
import { config } from '@/config';

// ============================================
// Mock 데이터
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
        createdById: 1,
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
        createdById: 2,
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
        createdById: 3,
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
        createdById: 4,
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
        createdById: 5,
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
        createdById: 6,
        createdAt: "1시간 전",
        status: "recruiting",
        hasActiveSession: false,
    }
];

const MOCK_MEMBERS_DATA: Record<string, GroupMember[]> = {
    "1": [
        { id: "1", name: "김철수", role: "leader", joinedAt: "2026-01-20" },
        { id: "2", name: "이영희", role: "member", joinedAt: "2026-01-21" },
        { id: "3", name: "박민수", role: "member", joinedAt: "2026-01-21" },
        { id: "4", name: "최지훈", role: "member", joinedAt: "2026-01-21" },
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
     * 그룹 목록 조회
     * Mock 모드: 로컬 Mock 데이터 반환
     * @returns 그룹 목록
     * @throws {ApiError} 조회 실패 시
     */
    async getGroups(): Promise<Group[]> {
        if (config.features.useMockData) {
            // Mock 데이터 반환 (딜레이 시뮬레이션)
            return new Promise((resolve) => {
                setTimeout(() => resolve(MOCK_GROUPS), 500);
            });
        }

        const response = await apiGet<import('@/types/backend').GroupSummaryResponse[] | { content: import('@/types/backend').GroupSummaryResponse[] }>('/api/groups?page=0&size=1000');

        // Handle paginated response (Spring Page<T>)
        let summaries: import('@/types/backend').GroupSummaryResponse[] = [];
        if ('content' in response && Array.isArray(response.content)) {
            summaries = response.content;
        } else if (Array.isArray(response)) {
            summaries = response;
        }

        // 백엔드 응답을 프론트엔드 Group 타입으로 변환
        return summaries.map(summary => ({
            id: String(summary.groupId),
            title: summary.title,
            description: summary.description,
            categories: summary.jobTags || [],
            currentMembers: summary.currentMemberCount,
            maxMembers: summary.maxMemberCount,
            createdBy: summary.leaderName,
            createdById: summary.leaderId,
            createdAt: '', // 백엔드에서 제공하지 않음
            status: summary.recruiting ? 'recruiting' : 'full',
            hasActiveSession: false // 백엔드에서 제공하지 않음
        }));
    },

    /**
     * 그룹 상세 조회
     * GET /api/groups/{groupId}
     */
    async getGroupDetail(id: string): Promise<GroupDetail> {
        // 실제 API 호출 (백엔드 GroupPageResponse)
        const response = await apiGet<GroupDetailResponse>(`/api/groups/${id}`);

        // 프론트엔드 GroupDetail 타입으로 변환 (UI 호환성 유지)
        return {
            id: String(response.groupId),
            title: response.title,
            description: response.description,
            categories: response.jobTags || [], // jobTags -> categories 매핑
            currentMembers: response.currentMemberCount,
            maxMembers: response.maxMembers,
            createdBy: response.leader.nickname,
            createdById: response.leader.userId,
            createdAt: response.createdAt,
            status: response.recruiting ? "recruiting" : "full",
            hasActiveSession: false, // 백엔드 미구현

            // Member 변환
            members: response.members.map(m => ({
                id: String(m.userId),
                name: m.nickname,
                role: m.role.toLowerCase() as "leader" | "member",
                joinedAt: m.joinedAt
            })),

            // 추가 정보 (UI에서 활용 가능하도록 확장 필요 시)
            // recentMemos: response.recentMemos 
        };
    },

    /**
     * 그룹 참가 요청
     * Mock 모드: 로컬 데이터에 멤버 추가
     * @param groupId - 참가할 그룹 ID
     * @returns void (성공 시 아무것도 반환하지 않음)
     * @throws {Error} 그룹을 찾을 수 없거나 인원이 초과된 경우
     */
    async joinGroup(groupId: string): Promise<void> {
        if (config.features.useMockData) {
            return new Promise((resolve, reject) => {
                setTimeout(() => {
                    const group = MOCK_GROUPS.find(g => g.id === groupId);
                    if (!group) {
                        reject(new Error("Group not found"));
                        return;
                    }

                    const members = MOCK_MEMBERS_DATA[groupId] || [];
                    // Check if already member (User ID "1" is assumed for current user)
                    const isMember = members.some(m => m.id === "1");

                    if (isMember) {
                        resolve();
                        return;
                    }

                    if (group.currentMembers >= group.maxMembers) {
                        reject(new Error("Group is full"));
                        return;
                    }

                    // Add member
                    if (!MOCK_MEMBERS_DATA[groupId]) MOCK_MEMBERS_DATA[groupId] = [];

                    MOCK_MEMBERS_DATA[groupId].push({
                        id: "1", // Current User ID
                        name: "나",
                        role: "member",
                        joinedAt: new Date().toISOString().split('T')[0]
                    });

                    group.currentMembers += 1;
                    resolve();
                }, 500);
            });
        }

        return apiPost<void>(`/api/groups/${groupId}/join`, {});
    },

    /**
     * 그룹 탈퇴
     * Mock 모드: 로컬 데이터에서 멤버 제거
     * @param groupId - 탈퇴할 그룹 ID
     * @returns void (성공 시 아무것도 반환하지 않음)
     * @throws {Error} 그룹을 찾을 수 없는 경우
     */
    async leaveGroup(groupId: string): Promise<void> {
        if (config.features.useMockData) {
            return new Promise((resolve, reject) => {
                setTimeout(() => {
                    const group = MOCK_GROUPS.find(g => g.id === groupId);
                    if (!group) {
                        reject(new Error("Group not found"));
                        return;
                    }

                    const members = MOCK_MEMBERS_DATA[groupId] || [];
                    const memberIndex = members.findIndex(m => m.id === "1");

                    if (memberIndex === -1) {
                        resolve(); // Not a member, do nothing
                        return;
                    }

                    // Remove member
                    members.splice(memberIndex, 1);
                    group.currentMembers = Math.max(0, group.currentMembers - 1);

                    resolve();
                }, 500);
            });
        }

        return apiPost<void>(`/api/groups/${groupId}/leave`);
    },

    /**
     * 그룹 미리보기 (메인 페이지용)
     * 최신 생성된 그룹 6개 조회
     * @returns 그룹 6개 배열
     * @throws {ApiError} 조회 실패 시
     */
    async getGroupPreview(): Promise<Group[]> {
        if (config.features.useMockData) {
            return new Promise((resolve) => {
                setTimeout(() => resolve(MOCK_GROUPS.slice(0, 6)), 500);
            });
        }

        // [수정] 백엔드 응답 타입을 명시적으로 지정하여 매핑 진행
        const response = await apiGet<import('@/types/backend').GroupSummaryResponse[] | { content: import('@/types/backend').GroupSummaryResponse[] }>('/api/groups/preview');

        let summaries: import('@/types/backend').GroupSummaryResponse[] = [];
        if ('content' in response && Array.isArray(response.content)) {
            summaries = response.content;
        } else if (Array.isArray(response)) {
            summaries = response;
        }

        // [핵심] 백엔드 응답(groupId)을 프론트엔드 Group 타입(id)으로 반드시 변환해야 합니다.
        return summaries.map(summary => ({
            id: String(summary.groupId), // 이 매핑이 없어서 undefined가 떴던 것입니다.
            title: summary.title,
            description: summary.description,
            categories: summary.jobTags || [],
            currentMembers: summary.currentMemberCount,
            maxMembers: summary.maxMemberCount,
            createdBy: summary.leaderName,
            createdById: summary.leaderId,
            createdAt: '',
            status: summary.recruiting ? 'recruiting' : 'full',
            hasActiveSession: false
        }));
    },

    /**
     * 그룹 삭제 (리더 전용)
     * @param groupId - 삭제할 그룹 ID
     * @returns void (성공 시 아무것도 반환하지 않음)
     * @throws {ApiError} 권한 없음 또는 그룹 없음
     */
    async deleteGroup(groupId: string): Promise<void> {
        if (config.features.useMockData) {
            return new Promise((resolve, reject) => {
                setTimeout(() => {
                    const groupIndex = MOCK_GROUPS.findIndex(g => g.id === groupId);
                    if (groupIndex === -1) {
                        reject(new Error("Group not found"));
                        return;
                    }
                    MOCK_GROUPS.splice(groupIndex, 1);
                    resolve();
                }, 500);
            });
        }

        return apiPost<void>(`/api/groups/${groupId}`, undefined, { method: 'DELETE' });
    },

    /**
     * 그룹 AI 분석 보고서 목록 조회
     * @param groupId - 그룹 ID
     * @param page - 페이지 번호 (0부터 시작)
     * @param size - 페이지 크기
     * @returns 보고서 목록 및 총 개수
     * @throws {ApiError} 그룹 멤버가 아니거나 그룹이 존재하지 않음
     */
    async getGroupReports(
        groupId: string,
        page: number = 0,
        size: number = 10
    ): Promise<{
        reports: {
            id: string;
            title: string;
            sessionDate: string;
            sessionDateRaw: string;
            duration: string;
        }[];
        totalCount: number;
    }> {
        if (config.features.useMockData) {
            // Mock: 백엔드 API 없을 때 임시 데이터
            return new Promise((resolve) => {
                setTimeout(() => {
                    resolve({
                        reports: [],
                        totalCount: 0
                    });
                }, 300);
            });
        }

        const response = await apiGet<ReportListResponse>(
            `/api/groups/${groupId}/reports?page=${page}&size=${size}`
        );

        return {
            reports: response.content.map(r => {
                const dateStr = r.date;
                const normalizedDate = (dateStr && !dateStr.endsWith('Z')) ? `${dateStr}Z` : dateStr;
                return {
                    id: String(r.reportId),
                    title: r.title,
                    sessionDate: new Date(normalizedDate).toLocaleString('ko-KR', {
                        year: 'numeric',
                        month: '2-digit',
                        day: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit'
                    }),
                    sessionDateRaw: normalizedDate,
                    duration: `${r.durationMinutes}분`
                };
            }),
            totalCount: response.totalElements
        };
    },

    /**
     * 가입 신청 승인 (모임장 전용)
     * PATCH /api/groups/{groupId}/requests/{requestId}/approve
     */
    async approveJoinRequest(requestId: number, groupId: number): Promise<void> {
        if (config.features.useMockData) {
            return new Promise((resolve) => setTimeout(resolve, 500));
        }
        return apiPost<void>(`/api/groups/${groupId}/requests/${requestId}/approve`, {}, { method: 'PATCH' });
    },

    /**
     * 가입 신청 거절 (모임장 전용)
     * PATCH /api/groups/{groupId}/requests/{requestId}/reject
     */
    async rejectJoinRequest(requestId: number, groupId: number): Promise<void> {
        if (config.features.useMockData) {
            return new Promise((resolve) => setTimeout(resolve, 500));
        }
        return apiPost<void>(`/api/groups/${groupId}/requests/${requestId}/reject`, {}, { method: 'PATCH' });
    },

    /**
     * 내가 가입 신청한 그룹 목록 조회 (PENDING 상태)
     * @returns 가입 신청 대기 중인 그룹 목록
     */
    async getMyJoinRequests(): Promise<import('@/types/backend').MyJoinRequestResponse[]> {
        if (config.features.useMockData) {
            return new Promise((resolve) => setTimeout(() => resolve([]), 500));
        }
        return apiGet<import('@/types/backend').MyJoinRequestResponse[]>('/api/users/me/join-requests');
    },

    /**
     * 내가 참여한 그룹 목록 조회
     * Mock 모드: MOCK_GROUPS 중 내가 참여한 것(로직상 구현)
     * @returns 참여 중인 그룹 목록
     */
    async getUserGroups(): Promise<Group[]> {
        if (config.features.useMockData) {
            return new Promise((resolve) => {
                setTimeout(() => {
                    // MOCK_MEMBERS_DATA를 뒤져서 내가(ID: "1") 포함된 그룹 찾기
                    const myGroupIds = Object.entries(MOCK_MEMBERS_DATA)
                        .filter(([_, members]) => members.some(m => m.id === "1"))
                        .map(([groupId]) => groupId);

                    const myGroups = MOCK_GROUPS.filter(g => myGroupIds.includes(g.id));
                    resolve(myGroups);
                }, 500);
            });
        }

        // 실제 API: /api/users/me/groups
        // MyGroupResponse 타입 사용 (hasActiveSession, deletedAt, isLeader, jobTags, maxMembers 포함)
        const response = await apiGet<import('@/types/backend').MyGroupResponse[]>('/api/users/me/groups');

        // 백엔드 원본 응답 확인
        console.log('[groupService] 백엔드 원본 응답:', response);

        // 백엔드 MyGroupResponse 응답을 프론트엔드 Group 모델로 변환
        // 백엔드 실제 필드: groupId, title, description, createdAt, deletedAt, memberCount, maxMembers, isLeader, hasActiveSession, jobTags
        return response.map(group => {
            // createdAt 파싱
            const createdAt = (() => {
                const date = group.createdAt;
                if (!date) return new Date().toISOString();
                if (Array.isArray(date)) {
                    const [year, month, day, hour = 0, minute = 0, second = 0] = date;
                    // 백엔드 배열 데이터를 UTC로 취급하여 ISO 스트림 생성
                    return new Date(Date.UTC(year, month - 1, day, hour, minute, second)).toISOString();
                }
                return typeof date === 'string' ? (date.endsWith('Z') ? date : `${date}Z`) : new Date().toISOString();
            })();

            // deletedAt 파싱
            const deletedAt = (() => {
                if (!group.deletedAt) return null;
                if (Array.isArray(group.deletedAt)) {
                    const [year, month, day, hour = 0, minute = 0, second = 0] = group.deletedAt;
                    // 백엔드 배열 데이터를 UTC로 취급하여 ISO 스트림 생성
                    return new Date(Date.UTC(year, month - 1, day, hour, minute, second)).toISOString();
                }
                return typeof group.deletedAt === 'string' ? (group.deletedAt.endsWith('Z') ? group.deletedAt : `${group.deletedAt}Z`) : null;
            })();

            return {
                id: String(group.groupId),
                title: group.title || '제목 없음',
                description: group.description || '',
                categories: group.jobTags || [], // jobTags -> categories 매핑
                currentMembers: group.memberCount || 0,
                maxMembers: group.maxMembers || 0, // 백엔드에서 제공
                createdBy: group.isLeader ? 'leader' : 'member', // isLeader 기반으로 임시 설정 (MyPage에서 role로 변환됨)
                createdById: 0, // MyGroupResponse에서 제공되지 않음
                createdAt: createdAt,
                status: (group.memberCount >= group.maxMembers) ? 'full' as const : 'recruiting' as const,
                hasActiveSession: group.hasActiveSession ?? false,
                deletedAt: deletedAt,
                isLeader: group.isLeader // 추가: MyPage에서 직접 사용 가능
            };
        });
    }
};
