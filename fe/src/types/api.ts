// ============================================
// 공통 응답 타입
// ============================================

export interface ApiSuccessResponse<T> {
    success: true;
    data: T;
    message?: string;
}

export interface ApiErrorResponse {
    success: false;
    message: string;
}

export type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse;

// ============================================
// 인증 관련 타입
// ============================================

export interface User {
    id: number;
    email: string;
    nickname: string;
    profileUrl?: string;
}

export interface LoginRequest {
    email: string;
    password: string;
}

export interface LoginResponse {
    success: true;
    data: {
        user: User;
    };
}

export interface SignupRequest {
    email: string;
    password: string;
    nickname: string;
}

export interface SignupResponse {
    success: true;
    message: string;
}

// ============================================
// 그룹 관련 타입
// ============================================

export interface CreateGroupRequest {
    title: string;
    description: string;
    maxMembers: number;
    jobIds: number[];  // 백엔드 요구사항: 직무 ID 배열
}


export interface CreateGroupResponse {
    groupId: number;
}

export interface Group {
    id: string; // 프론트엔드에서는 string으로 관리 (API 연동 시 number 변환 고려)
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

export interface GetGroupsResponse {
    groups: Group[];
}

export interface GroupMember {
    id: string;
    name: string;
    role: "leader" | "member";
    joinedAt: string;
}

export interface GroupDetail extends Group {
    members: GroupMember[];
}

// ============================================
// 에러 타입
// ============================================

export class ApiError extends Error {
    constructor(
        message: string,
        public statusCode?: number,
        public errorCode?: string
    ) {
        super(message);
        this.name = 'ApiError';
    }
}
