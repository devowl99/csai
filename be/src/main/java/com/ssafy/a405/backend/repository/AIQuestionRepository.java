package com.ssafy.a405.backend.repository;

import com.ssafy.a405.backend.domain.entity.AIQuestion;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface AIQuestionRepository extends JpaRepository<AIQuestion, Long> {

    // DB에 해당 그룹의 질문들이 존재하는지 확인
    boolean existsByGroupId(Long groupId);

    // 그룹 아이디로 아직 이용되지 않은 질문 목록 가져오기
    List<AIQuestion> findByGroupIdAndIsReadFalse(Long groupId);
}
