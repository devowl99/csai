package com.ssafy.a405.backend.repository;

import com.ssafy.a405.backend.domain.entity.StudyGroup;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.Optional;

public interface StudyGroupRepository extends JpaRepository<StudyGroup, Long>, StudyGroupRepositoryCustom {

    // 삭제되지 않은 그룹과 리더 함께 조회
    @Query("""
                select g
                from StudyGroup g
                join fetch g.leader
                where g.id = :groupId and g.deletedAt is null
            """)
    Optional<StudyGroup> findActiveByIdWithLeader(Long groupId);

    // 그룹이 존재하고 삭제되지 않았는지 확인
    boolean existsByIdAndDeletedAtIsNull(Long groupId);

    // 그룹명으로 그룹 찾기
    Optional<StudyGroup> findByTitle(String title);
}
