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

// 백엔드 통신용 사용자 정보 (userId 사용)
export interface BackendUser {
    userId: number;
    email: string;
    nickname: string;
    profileUrl?: string;
}

export interface LoginResponse {
    success: true;
    message: string;
    user: BackendUser;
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
    createdById: number;
    createdAt: string;
    status: "recruiting" | "full" | "in-progress";
    hasActiveSession?: boolean;
    deletedAt?: string | null; // 그룹 삭제 시간 (null이면 삭제되지 않음)
    sessionStartedAt?: string;
    activeParticipants?: number;
    isLeader?: boolean; // 그룹장 여부 (MyPage에서 사용)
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
// 그룹 상세 (백엔드 연동용)
// ============================================

export interface GroupDetailResponse {
    groupId: number;
    title: string;
    description: string;
    jobTags: string[];
    maxMembers: number;
    currentMemberCount: number;
    recruiting: boolean;
    isLeader: boolean;
    isMember: boolean;
    createdAt: string;

    leader: {
        userId: number;
        nickname: string;
    };

    members: {
        userId: number;
        nickname: string;
        role: 'LEADER' | 'MEMBER';
        joinedAt: string;
    }[];

    recentMemos: {
        memoId: number;
        authorId: number;
        authorNickname: string;
        content: string;
        createdAt: string;
        editable: boolean;
    }[];

    recentMemoCount: number;

    // AI 분석 보고서 (백엔드 업데이트로 추가됨)
    recentReports?: {
        reportId: number;
        title: string;
        date: string;
        durationMinutes: number;
    }[];

    recentReportCount?: number;

    canCreateMemo: boolean;
    canLeaveGroup: boolean;
}

// ============================================
// 메모 관련 타입
// ============================================

export interface Memo {
    memoId: number;
    authorId: number;
    authorNickname: string;
    content: string;
    createdAt: string;
    editable: boolean; // 현재 사용자가 수정 가능한지 여부
}

export interface CreateMemoRequest {
    content: string;
}

export interface UpdateMemoRequest {
    content: string;
}

export interface MemoListResponse {
    memos: Memo[];
    totalCount: number;
    hasNext: boolean;
}

// ============================================
// AI 관련 타입
// ============================================

export interface AITopic {
    id: number;
    content: string;
}

export interface AIQuestion {
    id: number;
    content: string;
}

// ============================================
// 보고서 관련 타입
// ============================================

export type ReportStatus = 'CREATING' | 'COMPLETED' | 'FAILED';

export interface ReportChunk {
    chunkId: number;          // Backend의 order를 chunkId로 사용 (질문 번호)
    order: number;
    questionTopic: string;
    answer: string;
    feedback: string;
    summary?: string;         // 답변 요약
    intent?: string;          // 질문과 답변의 의도 (BE: intention)
    emotionScores?: number[]; // 감정 분석 점수 배열 (BE: sentiment, -1~1 범위)
    pause?: string;           // 정적 구간 발생 횟수 및 피드백
    silence?: string;         // 전체 발화 중 침묵 비율 및 피드백
}

export interface ReportDetail {
    reportId: number;
    groupName: string;        // 스터디 그룹 이름 (Backend에서 추가됨)
    status: ReportStatus;
    createdAt: string;        // 보고서 생성 시간 (sessionStartTime 대체)
    chunks: ReportChunk[];
}

export interface ReportSummary {
    reportId: number;
    title: string;
    date: string;
    durationMinutes: number;
}

export interface ReportListResponse {
    content: ReportSummary[];
    pageable: {
        pageNumber: number;
        pageSize: number;
    };
    totalElements: number;
    totalPages: number;
}

// 보고서 스크랩 상태 응답
export interface SavedReportStatusResponse {
    scrapped: boolean;
}

// 그룹 보고서 목록 응답 (백엔드 반환 타입)
export interface GroupReportSummary {
    reportId: number;
    sessionTitle: string;
    startTime: string;
    endTime: string;
    createdAt: string;
}

export interface GroupReportsResponse {
    content: GroupReportSummary[];
    pageable: {
        pageNumber: number;
        pageSize: number;
    };
    totalElements: number;
    totalPages: number;
}

// ============================================
// 페이지네이션 공통 타입
// ============================================

export interface PageResponse<T> {
    content: T[];
    pageable: {
        pageNumber: number;
        pageSize: number;
    };
    totalElements: number;
    totalPages: number;
    last: boolean;
    first: boolean;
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
