package com.ssafy.a405.backend.repository;

import com.ssafy.a405.backend.domain.entity.Session;
import com.ssafy.a405.backend.domain.enums.SessionStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface VideoSessionRepository extends JpaRepository<Session, Long> {
    
    /**
     * 그룹의 활성 세션 조회 (READY, LIVE 상태)
     * @param groupId 그룹 ID
     * @param statuses 세션 상태 리스트 (READY, LIVE)
     * @return 활성 세션 (없으면 Optional.empty())
     */
    Optional<Session> findByGroup_IdAndSessionStatusIn(Long groupId, List<SessionStatus> statuses);
    
    /**
     * 그룹에 활성 세션이 존재하는지 확인
     * @param groupId 그룹 ID
     * @param statuses 세션 상태 리스트 (READY, LIVE)
     * @return 활성 세션 존재 여부
     */
    boolean existsByGroup_IdAndSessionStatusIn(Long groupId, List<SessionStatus> statuses);
}
