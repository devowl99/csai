package com.ssafy.a405.backend.service.ai;

import com.ssafy.a405.backend.domain.entity.AITopic;
import com.ssafy.a405.backend.domain.entity.StudyGroup;
import com.ssafy.a405.backend.repository.AITopicRepository;
import com.ssafy.a405.backend.repository.StudyGroupRepository;
import com.ssafy.a405.backend.dto.request.ai.AITopicCallbackRequest;
import com.ssafy.a405.backend.service.notification.NotificationService;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.Map;

@Service
@RequiredArgsConstructor
@Slf4j
public class AITopicCallbackService {

    private final AITopicRepository aiTopicRepository;
    private final StudyGroupRepository studyGroupRepository;
    private final NotificationService notificationService;

    @PersistenceContext
    private EntityManager em;

    @Transactional
    public void handle(AITopicCallbackRequest request) {

        // 실패 응답이면 경고 로그 띄우고 종료
        if (!"SUCCESS".equalsIgnoreCase(request.status())) {
            log.warn(
                    "AI Topic generation failed. groupId={}, requestId={}",
                    request.groupId(),
                    request.requestId()
            );
            return;
        }

        // 멱등성 방어: 이미 주제가 생성된 그룹이면 return
//        if (aiTopicRepository.existsByGroupId(request.groupId())) return;

        // StudyGroup 프록시 생성
        StudyGroup groupRef =
                em.getReference(StudyGroup.class, request.groupId());

        LocalDateTime now = LocalDateTime.now();

        // Builder로 AITopic 생성
        request.topics().stream()
                .filter(t -> t != null && !t.isBlank())
                .map(t -> AITopic.builder()
                        .group(groupRef)
                        .topic(t)
                        .createdAt(now)
                        .isRead(false)
                        .build()
                )
                .forEach(aiTopicRepository::save);

        // DB 저장 완료 후 SSE 이벤트 전송 (알림 토글에 표시되지 않음)
        studyGroupRepository.findActiveByIdWithLeader(request.groupId())
                .ifPresent(group -> {
                    if (group.getLeader() != null) {
                        notificationService.sendEventOnly(
                                group.getLeader().getId(),
                                "ai-generation-complete",
                                Map.of("groupId", request.groupId(), "type", "topics")
                        );
                        log.info("AI Topic generation complete event sent to user: {}", group.getLeader().getId());
                    }
                });
    }
}
