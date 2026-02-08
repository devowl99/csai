import { useState } from "react";
import { Button } from "@/app/components/ui/button";
import { Badge } from "@/app/components/ui/badge";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/app/components/ui/popover";
import { Bell } from "lucide-react";
import { NotificationItem } from "@/app/components/NotificationItem";
import { useNotification } from "@/app/contexts/NotificationContext";

export function NotificationDropdown() {
  const { unreadNotifications, unreadCount, markAsRead, deleteNotification, handleAction } = useNotification();
  const [isOpen, setIsOpen] = useState(false);

  // Wrapper for handleAction to close the popover after action
  const onAction = async (notification: any, action?: "approve" | "reject") => {
    await handleAction(notification, action);
    setIsOpen(false);
  };

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="sm" className="relative cursor-pointer">
          <Bell className="size-5" />
          {unreadCount > 0 && (
            <Badge className="absolute -top-1 -right-1 size-5 p-0 flex items-center justify-center text-xs bg-red-500">
              {unreadCount > 9 ? "9+" : unreadCount}
            </Badge>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-96 p-0" align="end">
        <div className="flex items-center justifytbetweenfy-between p-4 border-b">
          <h3 className="font-bold text-lg">알림</h3>
          {unreadCount > 0 && (
            <span className="flex items-center justify-center min-w-[20px] h-5 px-1.5 text-xs font-black text-white bg-red-500 rounded-full">
              {unreadCount}
            </span>
          )}
        </div>

        {unreadCount === 0 ? (
          <div className="p-8 text-center text-gray-500">
            <Bell className="size-12 mx-auto mb-3 text-gray-300" />
            <p className="text-sm">새로운 알림이 없습니다</p>
          </div>
        ) : (
          <div className="max-h-[400px] overflow-y-auto">
            {unreadNotifications.map((notification) => (
              <NotificationItem
                key={notification.id}
                notification={notification}
                onMarkAsRead={markAsRead}
                onDelete={deleteNotification}
                onAction={onAction}
              />
            ))}
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}