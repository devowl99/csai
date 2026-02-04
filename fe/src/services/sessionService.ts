import { apiPost, apiGet, apiDelete } from '@/lib/api';
import { StartSessionResponse, ActiveSessionResponse, EndSessionResponse } from '@/types/backend';

/**
 * 면접 세션 관리 서비스
 * Backend API: /api/groups/{groupId}/sessions
 */
export const sessionService = {
    /**
     * 세션 시작 (생성 및 시작)
     * POST /api/groups/{groupId}/sessions/start
     */
    async startSession(groupId: number): Promise<StartSessionResponse> {
        return apiPost<StartSessionResponse>(`/api/groups/${groupId}/sessions/start`);
    },

    /**
     * 활성 세션 조회
     * GET /api/groups/{groupId}/sessions/active
     */
    async getActiveSession(groupId: number): Promise<ActiveSessionResponse | null> {
        // Backend가 활성 세션이 없으면 { activeSession: null } 또는 null을 반환할 수 있음
        // 404가 아니라 200 OK에 null이 올 수 있음을 처리
        try {
            const response = await apiGet<ActiveSessionResponse | { activeSession: null }>(`/api/groups/${groupId}/sessions/active`);
            if ('activeSession' in response && response.activeSession === null) {
                return null;
            }
            return response as ActiveSessionResponse;
        } catch (error) {
            console.error('Failed to get active session:', error);
            return null;
        }
    },

    /**
     * 세션 종료
     * DELETE /api/groups/{groupId}/sessions/{sessionId}/end
     */
    async endSession(groupId: number, sessionId: number): Promise<EndSessionResponse> {
        return apiDelete<EndSessionResponse>(`/api/groups/${groupId}/sessions/${sessionId}/end`);
    },
};
