package com.ssafy.a405.backend.repository;

import com.ssafy.a405.backend.domain.entity.GroupJoinRequest;
import com.ssafy.a405.backend.domain.enums.JoinStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface GroupJoinRequestRepository extends JpaRepository<GroupJoinRequest, Long> {

    // 유저 아이디로 삭제되지 않은 그룹에 대해 joinStatus에 해당하는 가입 신청을 생성일 기준 내림차순으로 정렬하여 조회
    List<GroupJoinRequest> findByRequesterIdAndJoinStatusAndGroupDeletedAtIsNullOrderByCreatedAtDesc(
            Long requesterId,
            JoinStatus joinStatus
    );
    boolean existsByGroup_IdAndRequester_IdAndJoinStatus(Long groupId, Long requesterId, JoinStatus joinStatus);
}
