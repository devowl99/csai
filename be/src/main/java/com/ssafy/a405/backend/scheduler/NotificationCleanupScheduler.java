package com.ssafy.a405.backend.scheduler;

import com.ssafy.a405.backend.repository.NotificationRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

@Slf4j
@Component
@RequiredArgsConstructor
public class NotificationCleanupScheduler {

    private final NotificationRepository notificationRepository;

    @Value("${app.notification.retention-days:30}")
    private int retentionDays;

    /**
     * 매일 새벽 2시에 실행되어 오래된 알림 삭제
     * cron: 초 분 시 일 월 요일
     */
    @Transactional
    @Scheduled(cron = "0 0 2 * * *")
    public void cleanupOldNotifications() {
        LocalDateTime threshold = LocalDateTime.now().minusDays(retentionDays);

        log.info("[SCHEDULE] Starting notification cleanup. Retention Days: {}, Threshold: {}",
                retentionDays, threshold);

        try {
            notificationRepository.deleteByCreatedAtBefore(threshold);
            log.info("[SCHEDULE] Notification cleanup completed successfully.");
        } catch (Exception e) {
            log.error("[SCHEDULE] Error occurred during notification cleanup", e);
        }
    }
}
