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

    // 사용자별 SseEmitter 리스트를 저장하여 다중 탭 접속 지원
    private final Map<Long, java.util.List<SseEmitter>> emitters = new ConcurrentHashMap<>();

    private static final Long DEFAULT_TIMEOUT = 60L * 1000 * 60; // 1시간

    /**
     * SSE 알림 구독
     */
    public SseEmitter subscribe(Long userId) {
        // 새로운 Emitter 생성
        SseEmitter emitter = new SseEmitter(DEFAULT_TIMEOUT);

        // 해당 사용자의 Emitter 리스트에 추가
        emitters.computeIfAbsent(userId, k -> new java.util.concurrent.CopyOnWriteArrayList<>()).add(emitter);

        // 타임아웃/완료/에러 시 리스트에서 제거
        Runnable cleanup = () -> {
            log.info("SSE connection closed for userId: {}", userId);
            java.util.List<SseEmitter> userEmitters = emitters.get(userId);
            if (userEmitters != null) {
                userEmitters.remove(emitter);
                if (userEmitters.isEmpty()) {
                    emitters.remove(userId);
                }
            }
        };

        emitter.onTimeout(cleanup);
        emitter.onCompletion(cleanup);
        emitter.onError((e) -> cleanup.run());

        // 연결 설정을 위한 초기 이벤트 전송 (503 에러 방지)
        try {
            emitter.send(SseEmitter.event()
                    .name("connect")
                    .data("connected"));
        } catch (IOException e) {
            cleanup.run();
        }

        return emitter;
    }

    /**
     * 주기적으로 하트비트(더미 데이터)를 전송하여 연결 유지 (30초 간격)
     */
    @org.springframework.scheduling.annotation.Scheduled(fixedDelay = 30000)
    public void sendHeartbeat() {
        emitters.forEach((userId, userEmitters) -> {
            userEmitters.forEach(emitter -> {
                try {
                    emitter.send(SseEmitter.event()
                            .name("heartbeat")
                            .data("ping"));
                } catch (IOException e) {
                    // 유효하지 않은 emitter는 전송 중에 걸러짐 (이미 cleanup 로직이 작동 중이나 이중 확인)
                    userEmitters.remove(emitter);
                }
            });
            if (userEmitters.isEmpty()) {
                emitters.remove(userId);
            }
        });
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

    /**
     * DB 저장 없이 SSE 이벤트만 전송 (알림 토글에 표시되지 않음)
     * @param receiverId - 수신자 사용자 ID
     * @param eventType - 이벤트 타입 (예: "ai-generation-complete")
     * @param data - 이벤트 데이터
     */
    public void sendEventOnly(Long receiverId, String eventType, Map<String, Object> data) {
        sendToClientWithEventName(receiverId, eventType, data);
    }

    private void sendToClient(Long receiverId, Object data) {
        sendToClientWithEventName(receiverId, "notification", data);
    }

    private void sendToClientWithEventName(Long receiverId, String eventName, Object data) {
        java.util.List<SseEmitter> userEmitters = emitters.get(receiverId);
        if (userEmitters != null) {
            userEmitters.forEach(emitter -> {
                try {
                    emitter.send(SseEmitter.event()
                            .name(eventName)
                            .data(data));
                } catch (IOException e) {
                    userEmitters.remove(emitter);
                }
            });
            if (userEmitters.isEmpty()) {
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
        Notification notification = notificationRepository.findById(notificationId)
                .orElseThrow(() -> new IllegalArgumentException("Invalid Notification ID"));

        if (!notification.getReceiver().getId().equals(userId)) {
            throw new IllegalArgumentException("Unauthorized access to notification");
        }

        notification.markAsRead();
    }

}
