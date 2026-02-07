package com.ssafy.a405.backend.repository;

import com.ssafy.a405.backend.domain.entity.Session;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.Optional;

public interface InterviewSessionRepository extends JpaRepository<Session, Long> {

    boolean existsByGroup_IdAndHost_IdAndTitleAndStartTime(
            Long groupId,
            Long hostId,
            String title,
            LocalDateTime startTime
    );

    Optional<Session> findByGroup_TitleAndHost_EmailAndTitleAndStartTime(
            String groupTitle,
            String hostEmail,
            String title,
            LocalDateTime startTime
    );
}
