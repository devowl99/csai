
export interface MyGroupResponse {
    groupId: number; // 그룹 ID
    title: string; // 그룹 제목
    description: string;
    createdAt: string | number[]; // LocalDateTime (배열 또는 ISO string)
    deletedAt: string | number[] | null; // 그룹 삭제 시간 (null이면 삭제되지 않음)
    memberCount: number; // 멤버 수
    maxMembers: number; // 최대 인원
    isLeader: boolean; // 그룹장 여부
    hasActiveSession: boolean; // 활성 세션 여부 (READY, LIVE 상태)
    jobTags: string[]; // 직무 태그 목록
}

export interface GroupSummaryResponse {
    groupId: number;
    title: string;
    description: string;
    leaderName: string;
    leaderId: number;
    currentMemberCount: number;
    maxMemberCount: number;
    recruiting: boolean;
    jobTags: string[];
}

/**
 * Backend Notification API 응답 타입
 * 엔티티: com.ssafy.a405.backend.domain.entity.Notification
 * DTO: com.ssafy.a405.backend.dto.response.notification.NotificationResponse
 */
export interface NotificationResponse {
    id: number;
    senderId: number;
    senderName: string;
    notiType: 'JOIN_REQUEST' | 'JOIN_APPROVED' | 'JOIN_REJECTED' | 'REPORT_READY';
    message: string;
    isRead: boolean;
    requestId: number | null;  // 가입 신청 ID (JOIN_REQUEST, JOIN_APPROVED, JOIN_REJECTED)
    groupId: number | null;    // 그룹 ID (request를 통해 추출)
    reportId: number | null;   // 보고서 ID (REPORT_READY)
    createdAt: string;         // ISO 8601 format
}

/**
 * 세션 관련 API 응답 타입
 */
export interface StartSessionResponse {
    sessionId: number;
    status: 'READY' | 'LIVE' | 'COMPLETED';
    startTime: string;
    hostId: number;
}

export interface ActiveSessionResponse {
    sessionId: number;
    status: 'READY' | 'LIVE';
    startTime: string;
    hostId: number;
    hostNickname: string;
    participantCount: number;
}

export interface EndSessionResponse {
    sessionId: number;
    status: 'COMPLETED';
    endTime: string;
    reportId: number; // 생성된 보고서 ID
}

/**
 * 내가 가입 신청한 그룹 목록 응답 타입
 */
export interface MyJoinRequestResponse {
    groupId: number;
    title: string;
    description: string;
    groupCreatedAt: string | number[];
    joinStatus: 'PENDING' | 'APPROVED' | 'REJECTED';
    requestedAt: string | number[];
    decidedAt: string | number[] | null;
}
