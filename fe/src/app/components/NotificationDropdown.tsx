import { useState } from "react";
import { Button } from "@/app/components/ui/button";
import { Badge } from "@/app/components/ui/badge";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/app/components/ui/popover";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/app/components/ui/tabs";
import { Bell, Check, Trash2, ArrowRight } from "lucide-react";
import { NotificationItem, Notification } from "@/app/components/NotificationItem";
import { useNavigation } from "@/app/contexts/NavigationContext";

// Mock notifications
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

export function NotificationDropdown() {
  const { navigateTo, setSelectedGroupId } = useNavigation();
  const [notifications, setNotifications] = useState<Notification[]>(MOCK_NOTIFICATIONS);
  const [isOpen, setIsOpen] = useState(false);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const handleMarkAsRead = (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
    );
  };

  const handleMarkAllAsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  };

  const handleDelete = (id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  };

  const handleClearAll = () => {
    if (confirm("모든 알림을 삭제하시겠습니까?")) {
      setNotifications([]);
    }
  };

  const handleAction = (notification: Notification, action?: "approve" | "reject") => {
    // 참여 신청 처리
    if (notification.type === "join_request") {
      if (action === "approve") {
        console.log(`${notification.userName}님의 참여 신청을 승인했습니다.`);
        // TODO: API 호출하여 승인 처리
      } else if (action === "reject") {
        console.log(`${notification.userName}님의 참여 신청을 거절했습니다.`);
        // TODO: API 호출하여 거절 처리
      }
      // 알림 삭제
      handleDelete(notification.id);
      return;
    }

    // AI 분석 보고서 보기 버튼 클릭 시
    if (notification.type === "report_ready") {
      navigateTo("mypage");
      handleDelete(notification.id);
      setIsOpen(false);
      return;
    }

    // 가입 승인/거절 확인 버튼 클릭 시
    if (notification.type === "join_approved") {
      if (notification.groupId) {
        setSelectedGroupId(notification.groupId);
        navigateTo("group");
      }
      handleDelete(notification.id);
      setIsOpen(false);
      return;
    }

    if (notification.type === "join_rejected") {
      navigateTo("lobby");
      handleDelete(notification.id);
      setIsOpen(false);
      return;
    }
  };

  const handleViewAll = () => {
    navigateTo("notifications");
    setIsOpen(false);
  };

  const unreadNotifications = notifications.filter((n) => !n.isRead);

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="sm" className="relative">
          <Bell className="size-5" />
          {unreadCount > 0 && (
            <Badge className="absolute -top-1 -right-1 size-5 p-0 flex items-center justify-center text-xs bg-red-500">
              {unreadCount > 9 ? "9+" : unreadCount}
            </Badge>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-96 p-0" align="end">
        <div className="flex items-center justify-between p-4 border-b">
          <h3 className="font-bold text-lg">알림</h3>
        </div>

        {notifications.length === 0 ? (
          <div className="p-8 text-center text-gray-500">
            <Bell className="size-12 mx-auto mb-3 text-gray-300" />
            <p className="text-sm">알림이 없습니다</p>
          </div>
        ) : (
          <>
            <Tabs defaultValue="all" className="w-full">
              <TabsList className="w-full rounded-none border-b">
                <TabsTrigger value="all" className="rounded-none flex-1">
                  전체 ({notifications.length})
                </TabsTrigger>
              </TabsList>

              <div className="max-h-[400px] overflow-y-auto">
                <TabsContent value="all" className="m-0">
                  {notifications.slice(0, 5).map((notification) => (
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