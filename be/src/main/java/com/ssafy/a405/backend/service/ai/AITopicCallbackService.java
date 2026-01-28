package com.ssafy.a405.backend.service.ai;

import com.ssafy.a405.backend.domain.entity.AITopic;
import com.ssafy.a405.backend.domain.entity.StudyGroup;
import com.ssafy.a405.backend.repository.AITopicRepository;
import com.ssafy.a405.backend.dto.request.ai.AITopicCallbackRequest;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
public class AITopicCallbackService {

    private final AITopicRepository aiTopicRepository;

    @PersistenceContext
    private EntityManager em;

    @Transactional
    public void handle(AITopicCallbackRequest request) {

        // 실패 응답이면 종료
        if (!"SUCCESS".equalsIgnoreCase(request.status())) {
            return;
        }

        // 멱등성 방어
        if (aiTopicRepository.existsByGroupId(request.groupId())) {
            return;
        }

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
    }
}
