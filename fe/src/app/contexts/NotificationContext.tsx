
import { createContext, useContext, useState, useEffect, ReactNode, useMemo } from "react";
import { useAuth } from "@/app/contexts/AuthContext";
import { notificationService } from "@/services/notificationService";
import { groupService } from "@/services/groupService";
import { Notification } from "@/app/components/NotificationItem";
import { toast } from "sonner";
import { useNavigation } from "@/app/contexts/NavigationContext";

// ============================================
// Context 타입 정의
// ============================================

interface NotificationContextType {
    notifications: Notification[];
    unreadCount: number;
    unreadNotifications: Notification[];
    markAsRead: (id: string) => Promise<void>;
    deleteNotification: (id: string) => Promise<void>;
    handleAction: (notification: Notification, action?: "approve" | "reject") => Promise<void>;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

// ============================================
// Provider 컴포넌트
// ============================================

interface NotificationProviderProps {
    children: ReactNode;
}

export function NotificationProvider({ children }: NotificationProviderProps) {
    const { user } = useAuth();
    const { navigateTo, setSelectedGroupId, navigateToReport } = useNavigation();
    const [notifications, setNotifications] = useState<Notification[]>([]);

    // 안 읽은 알림 필터링
    const unreadNotifications = useMemo(() =>
        notifications.filter((n) => !n.isRead),
        [notifications]
    );

    const unreadCount = unreadNotifications.length;

    // 1. 초기 로딩 및 SSE 구독
    useEffect(() => {
        if (!user) {
            setNotifications([]);
            return;
        }

        // 초기 알림 로드
        const loadNotifications = async () => {
            try {
                const data = await notificationService.getNotifications(user.id);
                setNotifications(data);
            } catch (error) {
                console.error("Failed to load notifications:", error);
            }
        };
        loadNotifications();

        // SSE 구독
        // 전역에서 구독하므로 페이지 이동 시에도 끊기지 않음
        const cleanup = notificationService.subscribeSSE(user.id, (newNoti) => {
            setNotifications((prev) => [newNoti, ...prev]);
            // 필요하다면 여기서 토스트 알림을 띄울 수도 있음
            // toast.info("새로운 알림이 도착했습니다.");
        });

        return () => {
            cleanup();
        };
    }, [user]);

    // 2. 알림 읽음 처리
    const markAsRead = async (id: string) => {
        if (!user) return;

        // Optimistic Update
        setNotifications((prev) =>
            prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
        );

        try {
            await notificationService.markAsRead(id, user.id);
        } catch (error) {
            console.error("Failed to mark as read", error);
            // Rollback
            setNotifications((prev) =>
                prev.map((n) => (n.id === id ? { ...n, isRead: false } : n))
            );
            toast.error("읽음 처리에 실패했습니다.");
        }
    };

    // 3. 알림 삭제
    const deleteNotification = async (id: string) => {
        // Optimistic Update
        setNotifications((prev) => prev.filter((n) => n.id !== id));

        if (user) {
            try {
                await notificationService.markAsRead(id, user.id);
            } catch (error) {
                console.error("Failed to mark as read during delete:", error);
                // 삭제는 롤백하지 않음
            }
        }
    };

    // 4. 알림 액션 처리 (가입 승인/거절 등)
    const handleAction = async (notification: Notification, action?: "approve" | "reject") => {
        // 참여 신청 처리
        if (notification.type === "join_request") {
            if (!notification.requestId || !notification.groupId) {
                toast.error("잘못된 요청 데이터입니다.");
                return;
            }

            const requestId = Number(notification.requestId);
            const groupId = Number(notification.groupId);

            try {
                if (action === "approve") {
                    await groupService.approveJoinRequest(requestId, groupId);
                    toast.success(`${notification.userName}님의 신청을 승인했습니다.`);
                } else if (action === "reject") {
                    await groupService.rejectJoinRequest(requestId, groupId);
                    toast.success(`${notification.userName}님의 신청을 거절했습니다.`);
                }

                if (user) {
                    await notificationService.markAsRead(notification.id, user.id);
                }

                // 성공 시 목록에서 제거
                deleteNotification(notification.id);
            } catch (error) {
                console.error("Failed to process join request:", error);
                toast.error("요청 처리에 실패했습니다.");
            }
            return;
        }

        // AI 분석 보고서 보기
        if (notification.type === "report_ready") {
            if (notification.reportId) {
                navigateToReport(notification.reportId);
            } else {
                navigateTo("mypage");
            }
            if (user) await markAsRead(notification.id);
            deleteNotification(notification.id);
            return;
        }

        // 가입 승인/거절 확인
        if (notification.type === "join_approved") {
            if (notification.groupId) {
                setSelectedGroupId(notification.groupId);
            }
            if (user) await markAsRead(notification.id);
            deleteNotification(notification.id);
            return;
        }

        if (notification.type === "join_rejected") {
            navigateTo("lobby");
            if (user) await markAsRead(notification.id);
            deleteNotification(notification.id);
            return;
        }
    };

    const value = {
        notifications,
        unreadCount,
        unreadNotifications,
        markAsRead,
        deleteNotification,
        handleAction
    };

    return <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>;
}

// ============================================
// Custom Hook
// ============================================

export function useNotification() {
    const context = useContext(NotificationContext);
    if (context === undefined) {
        throw new Error("useNotification must be used within a NotificationProvider");
    }
    return context;
}
