import { useState, useEffect } from "react";
import { Button } from "@/app/components/ui/button";
import { Badge } from "@/app/components/ui/badge";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/app/components/ui/popover";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/app/components/ui/tabs";
import { Bell } from "lucide-react";
import { NotificationItem, Notification } from "@/app/components/NotificationItem";
import { useNavigation } from "@/app/contexts/NavigationContext";
import { useAuth } from "@/app/contexts/AuthContext"; // Import useAuth
import { notificationService } from "@/services/notificationService";
import { groupService } from "@/services/groupService";
import { toast } from "sonner";

export function NotificationDropdown() {
  const { navigateTo, setSelectedGroupId, navigateToReport } = useNavigation();
  const { user } = useAuth(); // Get user
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [isOpen, setIsOpen] = useState(false);

  // 안 읽은 알림만 필터링
  const unreadNotifications = notifications.filter((n) => !n.isRead);

  // Load notifications and Subscribe SSE
  useEffect(() => {
    if (!user) return;

    // 1. Initial Load
    const loadNotifications = async () => {
      try {
        const data = await notificationService.getNotifications(user.id);
        setNotifications(data);
      } catch (error) {
        console.error("Failed to load notifications:", error);
      }
    };
    loadNotifications();

    // 2. Subscribe SSE
    const cleanup = notificationService.subscribeSSE(user.id, (newNoti) => {
      setNotifications((prev) => [newNoti, ...prev]);
    });

    return () => {
      cleanup();
    };
  }, [user]);

  const handleMarkAsRead = async (id: string) => {
    if (!user) return;

    // 1. Optimistic Update (즉시 UI 반영)
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
    );

    try {
      // 2. Server Request
      await notificationService.markAsRead(id, user.id);
    } catch (error) {
      console.error("Failed to mark as read", error);

      // 3. 실패 시 롤백 (다시 안 읽음으로 복구)
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: false } : n))
      );

      toast.error("읽음 처리에 실패했습니다. 네트워크 상태를 확인해주세요.");
    }
  };

  const handleDelete = async (id: string) => {
    // 1. Optimistic Update (UI에서 즉시 제거)
    setNotifications((prev) => prev.filter((n) => n.id !== id));

    // 2. 서버에 읽음 처리 요청 (X를 눌러 지우는 것도 읽은 것으로 간주)
    if (user) {
      try {
        await notificationService.markAsRead(id, user.id);
      } catch (error) {
        console.error("Failed to mark as read during delete:", error);
        // 삭제(X) 시에는 롤백하지 않고 로그만 남깁니다. 
        // 사용자가 이미 '지우기'를 선택했으므로 다시 보여주는 것이 오히려 UX 방해가 될 수 있기 때문입니다.
      }
    }
  };

  const handleAction = async (notification: Notification, action?: "approve" | "reject") => {
    // 참여 신청 처리
    if (notification.type === "join_request") {
      // Backend에서 제공하는 requestId와 groupId 확인
      if (!notification.requestId || !notification.groupId) {
        toast.error("잘못된 요청 데이터입니다.");
        return;
      }

      const requestId = Number(notification.requestId);
      const groupId = Number(notification.groupId);

      if (!requestId || !groupId) {
        toast.error("잘못된 요청 데이터입니다.");
        return;
      }

      try {
        if (action === "approve") {
          await groupService.approveJoinRequest(requestId, groupId);
          toast.success(`${notification.userName}님의 신청을 승인했습니다.`);
          console.log(`${notification.userName}님의 참여 신청을 승인했습니다.`);
        } else if (action === "reject") {
          await groupService.rejectJoinRequest(requestId, groupId);
          toast.success(`${notification.userName}님의 신청을 거절했습니다.`);
          console.log(`${notification.userName}님의 참여 신청을 거절했습니다.`);
        }
        // 승인/거절 성공 시 읽음 처리도 함께 수행
        if (user) {
          await notificationService.markAsRead(notification.id, user.id);
        }
      } catch (error) {
        console.error("Failed to process join request:", error);
        toast.error("요청 처리에 실패했습니다.");
        return; // 실패 시 알림 삭제 안 함
      }

      // 성공 시 알림 삭제 (목록에서 제거)
      handleDelete(notification.id);
      return;
    }

    // AI 분석 보고서 보기 버튼 클릭 시
    if (notification.type === "report_ready") {
      if (notification.reportId) {
        navigateToReport(notification.reportId);
      } else {
        navigateTo("mypage");
      }
      if (user) await notificationService.markAsRead(notification.id, user.id);
      handleDelete(notification.id);
      setIsOpen(false);
      return;
    }

    // 가입 승인/거절 확인 버튼 클릭 시
    if (notification.type === "join_approved") {
      if (notification.groupId) {
        setSelectedGroupId(notification.groupId);
        // NavigationContext에 의해 setSelectedGroupId 호출 시 자동으로 상세 페이지(/groups/:id)로 이동합니다.
        // 따라서 별도의 navigateTo 호출은 필요하지 않습니다.
      }
      if (user) await notificationService.markAsRead(notification.id, user.id);
      handleDelete(notification.id);
      setIsOpen(false);
      return;
    }

    if (notification.type === "join_rejected") {
      navigateTo("lobby");
      if (user) await notificationService.markAsRead(notification.id, user.id);
      handleDelete(notification.id);
      setIsOpen(false);
      return;
    }
  };

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="sm" className="relative">
          <Bell className="size-5" />
          {notifications.filter((n) => !n.isRead).length > 0 && (
            <Badge className="absolute -top-1 -right-1 size-5 p-0 flex items-center justify-center text-xs bg-red-500">
              {notifications.filter((n) => !n.isRead).length > 9 ? "9+" : notifications.filter((n) => !n.isRead).length}
            </Badge>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-96 p-0" align="end">
        <div className="flex items-center justify-between p-4 border-b">
          <h3 className="font-bold text-lg">알림</h3>
        </div>

        {unreadNotifications.length === 0 ? (
          <div className="p-8 text-center text-gray-500">
            <Bell className="size-12 mx-auto mb-3 text-gray-300" />
            <p className="text-sm">새로운 알림이 없습니다</p>
          </div>
        ) : (
          <>
            <Tabs defaultValue="all" className="w-full">
              <TabsList className="w-full rounded-none border-b">
                <TabsTrigger value="all" className="rounded-none flex-1">
                  안 읽음 ({unreadNotifications.length})
                </TabsTrigger>
              </TabsList>

              <div className="max-h-[400px] overflow-y-auto">
                <TabsContent value="all" className="m-0">
                  {unreadNotifications.map((notification) => (
                    <NotificationItem
                      key={notification.id}
                      notification={notification}
                      onMarkAsRead={handleMarkAsRead}
                      onDelete={handleDelete}
                      onAction={handleAction}
                    />
                  ))}
                </TabsContent>
              </div>
            </Tabs>
          </>
        )}
      </PopoverContent>
    </Popover>
  );
}