package com.ssafy.a405.backend.repository;

import com.ssafy.a405.backend.domain.entity.AIQuestion;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AIQuestionRepository extends JpaRepository<AIQuestion, Long> {
    boolean existsByGroupId(Long groupId);
}
