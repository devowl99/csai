package com.ssafy.a405.backend.repository;

import com.ssafy.a405.backend.domain.entity.GroupJoinRequest;
import com.ssafy.a405.backend.domain.enums.JoinStatus;
import org.springframework.data.jpa.repository.JpaRepository;

public interface GroupJoinRequestRepository extends JpaRepository<GroupJoinRequest, Long> {
    boolean existsByGroup_IdAndRequester_IdAndJoinStatus(Long groupId, Long requesterId, JoinStatus joinStatus);
}
