package com.ssafy.a405.backend.repository;

import com.ssafy.a405.backend.domain.entity.Notification;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.List;

public interface NotificationRepository extends JpaRepository<Notification, Long> {
    List<Notification> findAllByReceiverIdOrderByCreatedAtDesc(Long receiverId);

    void deleteByCreatedAtBefore(LocalDateTime dateTime);
}
