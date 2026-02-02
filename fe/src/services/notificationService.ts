import { apiGet, apiPost } from '@/lib/api';
import { config } from '@/config';
import { Notification } from '@/app/components/NotificationItem'; // Assuming Notification type is exported from here or types file

// ============================================
// Mock 데이터
// ============================================

const MOCK_NOTIFICATIONS: Notification[] = [
    {
        id: "1",
        type: "join_request",
        title: "새로운 참여 신청",
        message: "이영희님이 '네이버 백엔드 면접 스터디' 그룹에 참여를 신청했습니다.",
        timestamp: "5분 전",
        isRead: false,
        actionUrl: "/group/1",
        groupId: "1",
        userName: "이영희",
    },
    {
        id: "2",
        type: "join_request",
        title: "새로운 참여 신청",
        message: "박민수님이 '카카오 풀스택 준비반' 그룹에 참여를 신청했습니다.",
        timestamp: "15분 전",
        isRead: false,
        actionUrl: "/group/2",
        groupId: "2",
        userName: "박민수",
    },
    {
        id: "3",
        type: "report_ready",
        title: "AI 분석 보고서 완성",
        message: "2026-01-21 세션의 AI 분석 보고서가 준비되었습니다. 지금 확인해보세요!",
        timestamp: "1시간 전",
        isRead: false,
        actionUrl: "/mypage?tab=reports",
    },
    {
        id: "5",
        type: "join_approved",
        title: "참여 신청이 승인되었습니다",
        message: "'삼성전자 SW 직군 대비' 그룹 참여 신청이 승인되었습니다. 이제 그룹 활동을 시작할 수 있습니다.",
        timestamp: "5시간 전",
        isRead: true,
        actionUrl: "/group/3",
        groupId: "3",
    },
    {
        id: "6",
        type: "join_rejected",
        title: "참여 신청이 거절되었습니다",
        message: "'LG CNS 알고리즘 스터디' 그룹 참여 신청이 거절되었습니다. 다른 그룹을 찾아보세요.",
        timestamp: "1일 전",
        isRead: false,
        actionUrl: "/lobby",
    },
];

// ============================================
// Notification API 서비스
// ============================================

export const notificationService = {
    /**
     * 알림 목록 조회
     */
    async getNotifications(): Promise<Notification[]> {
        if (config.features.useMockData) {
            await new Promise((resolve) => setTimeout(resolve, 300));
            return [...MOCK_NOTIFICATIONS]; // Return copy to avoid mutation issues
        }
        const response = await apiGet<any[]>('/api/notifications');
        return response.map(item => ({
            ...item,
            type: item.type.toLowerCase() as Notification['type']
        }));
    },

    /**
     * 알림 읽음 처리
     */
    async markAsRead(id: string): Promise<void> {
        if (config.features.useMockData) {
            await new Promise((resolve) => setTimeout(resolve, 100));
            const index = MOCK_NOTIFICATIONS.findIndex((n) => n.id === id);
            if (index !== -1) {
                MOCK_NOTIFICATIONS[index].isRead = true;
            }
            return;
        }
        return apiPost<void>(`/api/notifications/${id}/read`);
    },

    /**
     * 모든 알림 읽음 처리
     */
    async markAllAsRead(): Promise<void> {
        if (config.features.useMockData) {
            await new Promise((resolve) => setTimeout(resolve, 300));
            MOCK_NOTIFICATIONS.forEach((n) => (n.isRead = true));
            return;
        }
        return apiPost<void>('/api/notifications/read-all');
    },

    /**
     * 알림 삭제
     */
    async deleteNotification(id: string): Promise<void> {
        if (config.features.useMockData) {
            await new Promise((resolve) => setTimeout(resolve, 100));
            const index = MOCK_NOTIFICATIONS.findIndex((n) => n.id === id);
            if (index !== -1) {
                MOCK_NOTIFICATIONS.splice(index, 1);
            }
            return;
        }
        return apiPost<void>(`/api/notifications/${id}`, undefined, { method: 'DELETE' });
    },
};
