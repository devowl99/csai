import { apiGet, apiPost, apiPatch } from '@/lib/api';
import { config } from '@/config';
import { Notification } from '@/app/components/NotificationItem';

// ============================================
// Mock 데이터 (Fallback)
// ============================================
const MOCK_NOTIFICATIONS: Notification[] = [
    {
        id: "1", type: "join_request", title: "새로운 참여 신청",
        message: "이영희님이 '네이버 백엔드 면접 스터디' 그룹에 참여를 신청했습니다.",
        timestamp: "5분 전", isRead: false, actionUrl: "/group/1", groupId: "1", userName: "이영희",
    },
    // ... other mocks (omitted for brevity)
];

// ============================================
// Helper: Backend Response -> Frontend Model
// ============================================
function mapToFrontendNotification(item: import('@/types/backend').NotificationResponse): Notification {
    // 1. Title & Action URL Derivation
    let title = "알림";
    let actionUrl = "/lobby";

    switch (item.notiType) {
        case "JOIN_REQUEST":
            title = "새로운 참여 신청";
            actionUrl = item.groupId ? `/group/${item.groupId}` : "/lobby";
            break;
        case "JOIN_APPROVED":
            title = "참여 신청 승인";
            actionUrl = item.groupId ? `/group/${item.groupId}` : "/lobby";
            break;
        case "JOIN_REJECTED":
            title = "참여 신청 거절";
            actionUrl = "/lobby";
            break;
        case "REPORT_READY":
            title = "분석 보고서 도착";
            actionUrl = "/mypage?tab=reports";
            break;
    }

    // 2. 타임스탬프 포맷팅 (ISO 문자열을 읽기 쉬운 형식으로 변환)
    // 백엔드에서 'Z' 없이 ISO 문자열을 보낼 경우를 처리합니다.
    // 'Z'를 추가하면 브라우저가 이를 UTC로 인식하여 한국 시간(KST, +9시간)으로 자동 변환합니다.
    const dateStr = item.createdAt;
    const normalizedDate = (dateStr && !dateStr.endsWith('Z')) ? `${dateStr}Z` : dateStr;

    const timestamp = normalizedDate ? new Date(normalizedDate).toLocaleString('ko-KR', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
    }) : "방금 전";

    return {
        id: String(item.id),
        type: item.notiType.toLowerCase() as Notification['type'],
        title: title,
        message: item.message,
        timestamp: timestamp,
        isRead: item.isRead,
        actionUrl: actionUrl,
        userName: item.senderName,
        requestId: item.requestId ? String(item.requestId) : undefined,
        groupId: item.groupId ? String(item.groupId) : undefined,
        reportId: item.reportId ? String(item.reportId) : undefined,
    };
}

// ============================================
// Notification API 서비스
// ============================================

export const notificationService = {
    /**
     * [New] SSE 실시간 알림 구독
     * @param userId - 로그인한 사용자 ID
     * @param onMessage - 알림 수신 시 실행할 콜백
     * @returns cleanup function (연결 종료)
     */
    subscribeSSE(userId: number, onMessage: (noti: Notification) => void): () => void {
        let eventSource: EventSource | null = null;
        let isClosing = false;
        let reconnectTimeout: NodeJS.Timeout | null = null;

        const connect = () => {
            if (isClosing) return;

            const url = `${config.api.baseUrl}/api/notifications/subscribe?userId=${userId}`;
            console.log(`[Notification] SSE Connecting...: ${url}`);

            eventSource = new EventSource(url, { withCredentials: true });

            eventSource.onopen = () => {
                console.log("[Notification] SSE Connection opened");
            };

            eventSource.addEventListener("notification", (event) => {
                try {
                    const data = JSON.parse(event.data);
                    console.log("[Notification] SSE Message received:", data);
                    const noti = mapToFrontendNotification(data);
                    onMessage(noti);
                } catch (e) {
                    console.error("[Notification] SSE JSON parsing failed:", e);
                }
            });

            // 커스텀 이벤트 리스닝 (ai-generation-complete, session-started, session-ended, group-join-approved, group-join-rejected)
            const customEventTypes = [
                "ai-generation-complete",
                "session-started",
                "session-ended",
                "group-join-approved",
                "group-join-rejected"
            ];

            customEventTypes.forEach(eventType => {
                eventSource.addEventListener(eventType, (event) => {
                    try {
                        const data = JSON.parse(event.data);
                        console.log(`[SSE] Custom event received: ${eventType}`, data);
                        // 전역 이벤트로 전파
                        window.dispatchEvent(new CustomEvent('sse-custom-event', {
                            detail: { type: eventType, data }
                        }));
                    } catch (e) {
                        console.error(`[SSE] Custom event parsing failed for ${eventType}:`, e);
                    }
                });
            });

            eventSource.onerror = (err) => {
                console.error("[Notification] SSE Connection error:", err);
                if (eventSource) {
                    eventSource.close();
                    eventSource = null;
                }

                // 에러 발생 시 5초 후 재연결 시도 (비정상 종료 시 자동 복구)
                if (!isClosing) {
                    console.log("[Notification] Scheduling SSE reconnection in 5s...");
                    reconnectTimeout = setTimeout(connect, 5000);
                }
            };
        };

        connect();

        // Return cleanup function to be called on component unmount
        return () => {
            console.log("[Notification] Terminating SSE connection");
            isClosing = true;
            if (reconnectTimeout) {
                clearTimeout(reconnectTimeout);
            }
            if (eventSource) {
                eventSource.close();
                eventSource = null;
            }
        };
    },

    /**
     * 알림 목록 조회
     */
    async getNotifications(userId: number): Promise<Notification[]> {
        if (config.features.useMockData) {
            await new Promise((resolve) => setTimeout(resolve, 300));
            return [...MOCK_NOTIFICATIONS];
        }

        const response = await apiGet<any[]>(`/api/notifications?userId=${userId}`);
        return response.map(mapToFrontendNotification);
    },

    /**
     * 알림 읽음 처리
     * Method: POST -> PATCH 변경 / userId 파라미터 추가
     */
    async markAsRead(id: string, userId: number): Promise<void> {
        if (config.features.useMockData) {
            const index = MOCK_NOTIFICATIONS.findIndex((n) => n.id === id);
            if (index !== -1) MOCK_NOTIFICATIONS[index].isRead = true;
            return;
        }
        // PATCH /api/notifications/{id}
        // Backend resolves userId via token, so query param is not needed (and might cause issues if backend enforces strict params, though usually ignored)
        // Controller: @PatchMapping("/{id}") markAsRead(@PathVariable Long id, @AuthenticationPrincipal UserDetails userDetails)
        return apiPatch<void>(`/api/notifications/${id}`);
    },

    /**
     * 모든 알림 읽음 처리 (Backend 미지원)
     */
    async markAllAsRead(): Promise<void> {
        console.warn("[Notification] markAllAsRead is not supported by Backend.");
        if (config.features.useMockData) {
            MOCK_NOTIFICATIONS.forEach((n) => (n.isRead = true));
        }
    },

    /**
     * 알림 삭제 (Backend 미지원)
     */
    async deleteNotification(id: string): Promise<void> {
        console.warn("[Notification] deleteNotification is not supported by Backend.");
        if (config.features.useMockData) {
            const index = MOCK_NOTIFICATIONS.findIndex((n) => n.id === id);
            if (index !== -1) MOCK_NOTIFICATIONS.splice(index, 1);
        }
    },
};
