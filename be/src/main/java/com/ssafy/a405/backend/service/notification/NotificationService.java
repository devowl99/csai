package com.ssafy.a405.backend.service.notification;

import com.ssafy.a405.backend.domain.entity.GroupJoinRequest;
import com.ssafy.a405.backend.domain.entity.Notification;
import com.ssafy.a405.backend.domain.entity.Report;
import com.ssafy.a405.backend.domain.entity.User;
import com.ssafy.a405.backend.domain.enums.NotificationType;
import com.ssafy.a405.backend.dto.response.notification.NotificationResponse;
import com.ssafy.a405.backend.repository.GroupJoinRequestRepository;
import com.ssafy.a405.backend.repository.NotificationRepository;
import com.ssafy.a405.backend.repository.ReportRepository;
import com.ssafy.a405.backend.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class NotificationService {

    private final NotificationRepository notificationRepository;
    private final GroupJoinRequestRepository groupJoinRequestRepository;
    private final UserRepository userRepository;
    private final ReportRepository reportRepository;

    // 사용자별 SseEmitter를 저장하는 인메모리 캐시
    // 동시 접속 처리를 위해 ConcurrentHashMap 사용
    private final Map<Long, SseEmitter> emitters = new ConcurrentHashMap<>();

    private static final Long DEFAULT_TIMEOUT = 60L * 1000 * 60; // 1시간

    /**
     * SSE 알림 구독
     */
    public SseEmitter subscribe(Long userId) {
        // 새로운 Emitter 생성
        SseEmitter emitter = new SseEmitter(DEFAULT_TIMEOUT);

        // 메모리에 저장
        emitters.put(userId, emitter);

        // 타임아웃 발생 시 제거
        emitter.onTimeout(() -> {
            log.info("SSE timeout for userId: {}", userId);
            emitters.remove(userId);
        });

        // 완료 시 제거
        emitter.onCompletion(() -> {
            log.info("SSE completed for userId: {}", userId);
            emitters.remove(userId);
        });

        // 에러 발생 시 제거
        emitter.onError((e) -> {
            log.error("SSE error for userId: {}: {}", userId, e.getMessage());
            emitters.remove(userId);
        });

        // 연결 설정을 위한 더미 이벤트 전송 (503 에러 방지)
        try {
            emitter.send(SseEmitter.event()
                    .name("connect")
                    .data("connected"));
        } catch (IOException e) {
            log.error("Failed to send initial SSE event for userId: {}", userId);
            emitters.remove(userId);
        }

        return emitter;
    }

    /**
     * 시스템 알림 발송 (발신자가 SYSTEM)
     */
    @Transactional
    public void sendSystemNotification(User receiver, NotificationType type, String message, Long relatedId) {
        User systemUser = getSystemUser();
        send(receiver, systemUser, type, message, relatedId);
    }

    /**
     * 일반 알림 발송
     */
    @Transactional
    public void send(User receiver, User sender, NotificationType type, String message, Long relatedId) {
        // 1. 관련 엔티티 조회 (FK)
        GroupJoinRequest request = null;
        Report report = null;

        if (type == NotificationType.JOIN_REQUEST ||
                type == NotificationType.JOIN_APPROVED ||
                type == NotificationType.JOIN_REJECTED) {

            if (relatedId != null) {
                request = groupJoinRequestRepository.findById(relatedId).orElse(null);
            }
        } else if (type == NotificationType.REPORT_READY) {
            if (relatedId != null) {
                report = reportRepository.findById(relatedId).orElse(null);
            }
        }

        // 2. 알림 엔티티 생성
        Notification notification = Notification.builder()
                .receiver(receiver)
                .sender(sender)
                .notiType(type)
                .message(message)
                .request(request)
                .report(report)
                .build();

        // 3. DB 저장
        Notification saved = notificationRepository.save(notification);

        // 4. SSE를 통한 실시간 알림 전송
        sendToClient(receiver.getId(), NotificationResponse.from(saved));
    }

    private void sendToClient(Long receiverId, Object data) {
        SseEmitter emitter = emitters.get(receiverId);
        if (emitter != null) {
            try {
                emitter.send(SseEmitter.event()
                        .name("notification")
                        .data(data));
            } catch (IOException e) {
                log.error("Failed to push notification to userId: {}", receiverId);
                emitters.remove(receiverId);
            }
        }
    }

    private User getSystemUser() {
        return userRepository.findByEmail("system@a405.com")
                .orElseThrow(() -> new IllegalStateException("SYSTEM user not found. Check Seeder."));
    }

    /**
     * 사용자의 모든 알림 조회
     */
    @Transactional(readOnly = true)
    public List<NotificationResponse> getMyNotifications(Long userId) {
        return notificationRepository.findAllByReceiverIdOrderByCreatedAtDesc(userId).stream()
                .map(NotificationResponse::from)
                .collect(Collectors.toList());
    }

    /**
     * 알림 읽음 처리
     */
    @Transactional
    public void markAsRead(Long notificationId, Long userId) {
        log.info("Marking notification as read. NotiID: {}, UserID: {}", notificationId, userId);
        Notification notification = notificationRepository.findById(notificationId)
                .orElseThrow(() -> new IllegalArgumentException("Invalid Notification ID"));

        if (!notification.getReceiver().getId().equals(userId)) {
            log.warn("Unauthorized markAsRead attempt. NotiOwner: {}, RequestUser: {}",
                    notification.getReceiver().getId(), userId);
            throw new IllegalArgumentException("Unauthorized access to notification");
        }

        log.info("Before change - Notification {} isRead: {}", notification.getId(), notification.isRead());
        notification.markAsRead();
        log.info("After change - Notification {} isRead: {}", notification.getId(), notification.isRead());

        notificationRepository.save(notification);
        notificationRepository.flush(); // 강제 DB 반영
        log.info("Notification saved and flushed.");
    }

}
