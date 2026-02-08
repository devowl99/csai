import { Badge } from "@/app/components/ui/badge";
import { Button } from "@/app/components/ui/button";
import {
  UserPlus,
  Video,
  FileText,
  Users,
  CheckCircle,
  XCircle,
  MessageSquare,
  Bell,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

export interface Notification {
  id: string;
  type: "join_request" | "report_ready" | "join_approved" | "join_rejected";
  title: string;
  message: string;
  timestamp: string;
  isRead: boolean;
  actionUrl?: string;
  userName?: string; // 참여 신청자 이름
  requestId?: string; // 가입 신청 ID (JOIN_REQUEST 처리용)
  groupId?: string;
  reportId?: string | number;
}

interface NotificationItemProps {
  notification: Notification;
  onMarkAsRead: (id: string) => void;
  onDelete: (id: string) => void;
  onAction?: (notification: Notification, action?: "approve" | "reject") => void;
}

const NOTIFICATION_ICONS = {
  join_request: UserPlus,
  report_ready: FileText,
  join_approved: CheckCircle,
  join_rejected: XCircle,
};

const NOTIFICATION_COLORS = {
  join_request: "text-blue-600 bg-blue-100",
  report_ready: "text-purple-600 bg-purple-100",
  join_approved: "text-green-600 bg-green-100",
  join_rejected: "text-red-600 bg-red-100",
};

export function NotificationItem({
  notification,
  onMarkAsRead,
  onDelete,
  onAction,
}: NotificationItemProps) {
  const Icon = NOTIFICATION_ICONS[notification.type];
  const colorClass = NOTIFICATION_COLORS[notification.type];

  return (
    <div
      className={cn(
        "p-4 border-b last:border-b-0 hover:bg-gray-50 transition-colors relative group"
      )}
    >
      {/* Delete button */}
      <Button
        size="sm"
        variant="ghost"
        className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity size-6 p-0"
        onClick={(e) => {
          e.stopPropagation();
          onDelete(notification.id);
        }}
      >
        <X className="size-3" />
      </Button>

      <div className="flex gap-3 items-start">
        {/* Icon */}
        <div className={cn("w-9 h-9 p-2 rounded-full flex-shrink-0 flex items-center justify-center", colorClass)}>
          <Icon className="size-5" />
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2 mb-1">
            <h4 className="font-semibold text-sm text-gray-900 pr-6">
              {notification.title}
            </h4>
          </div>

          <p className="text-sm text-gray-600 mb-2 line-clamp-2">
            {notification.message}
          </p>

          <div className="flex items-center justify-between">
            <span className="text-xs text-gray-500">{notification.timestamp}</span>

            <div className="flex items-center gap-2">
              {!notification.isRead &&
                notification.type !== "join_request" &&
                notification.type !== "report_ready" && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-xs h-7"
                    onClick={() => onMarkAsRead(notification.id)}
                  >
                    읽음 표시
                  </Button>
                )}

              {/* 참여 신청: 수락/거절 버튼 */}
              {notification.type === "join_request" && onAction && (
                <>
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-xs h-7 text-red-600 hover:text-red-700 hover:bg-red-50 border-red-300 cursor-pointer"
                    onClick={() => onAction(notification, "reject")}
                  >
                    거절
                  </Button>
                  <Button
                    size="sm"
                    className="text-xs h-7 bg-blue-600 hover:bg-blue-700 cursor-pointer"
                    onClick={() => onAction(notification, "approve")}
                  >
                    수락
                  </Button>
                </>
              )}

              {/* AI 분석 보고서: 보기 버튼만 */}
              {notification.type === "report_ready" && onAction && (
                <Button
                  size="sm"
                  className="text-xs h-7 cursor-pointer"
                  onClick={() => onAction(notification)}
                >
                  보기
                </Button>
              )}

              {/* 가입 승인/거절: 확인 버튼 */}
              {(notification.type === "join_approved" ||
                notification.type === "join_rejected") &&
                onAction && (
                  <Button
                    size="sm"
                    className="text-xs h-7 cursor-pointer"
                    onClick={() => onAction(notification)}
                  >
                    확인
                  </Button>
                )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}