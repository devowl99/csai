package com.ssafy.a405.backend.dto.response.notification;

import com.ssafy.a405.backend.domain.entity.Notification;
import com.ssafy.a405.backend.domain.enums.NotificationType;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.annotation.JsonFormat;

@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor
@Builder
public class NotificationResponse {

    private Long id;
    private Long senderId;
    private String senderName;
    private NotificationType notiType;
    private String message;

    @JsonProperty("isRead")
    private boolean isRead;

    private Long requestId;
    private Long groupId;
    private Long reportId;

    @JsonFormat(shape = JsonFormat.Shape.STRING, pattern = "yyyy-MM-dd'T'HH:mm:ss", timezone = "Asia/Seoul")
    private LocalDateTime createdAt;

    public static NotificationResponse from(Notification notification) {
        return NotificationResponse.builder()
                .id(notification.getId())
                .senderId(notification.getSender().getId())
                .senderName(notification.getSender().getNickname())
                .notiType(notification.getNotiType())
                .message(notification.getMessage())
                .isRead(notification.isRead())
                .requestId(notification.getRequest() != null ? notification.getRequest().getId() : null)
                .groupId(notification.getRequest() != null ? notification.getRequest().getGroup().getId() : null)
                .reportId(notification.getReport() != null ? notification.getReport().getId() : null)
                .createdAt(notification.getCreatedAt())
                .build();
    }
}
