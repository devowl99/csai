
export interface MyGroupResponse {
    groupId: number;
    groupName: string;
    description: string;
    tags: string[]; // jobTags or tags
    maxMembers: number;
    currentMemberCount: number;
    recruiting: boolean;
    leaderName: string; // or leaderNickname
    leaderId: number;
    createdAt: string;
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
}

export interface EndSessionResponse {
    sessionId: number;
    status: 'COMPLETED';
    endTime: string;
    reportId: number; // 생성된 보고서 ID
}
