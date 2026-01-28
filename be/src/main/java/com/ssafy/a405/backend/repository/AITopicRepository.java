package com.ssafy.a405.backend.repository;

import com.ssafy.a405.backend.domain.entity.AITopic;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AITopicRepository extends JpaRepository<AITopic, Long> {
    boolean existsByGroupId(Long groupId);
}