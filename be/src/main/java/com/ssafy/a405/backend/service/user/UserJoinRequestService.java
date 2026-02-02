package com.ssafy.a405.backend.service.user;

import com.ssafy.a405.backend.domain.entity.GroupJoinRequest;
import com.ssafy.a405.backend.domain.entity.StudyGroup;
import com.ssafy.a405.backend.domain.enums.JoinStatus;
import com.ssafy.a405.backend.dto.response.user.MyJoinRequestResponse;
import com.ssafy.a405.backend.repository.GroupJoinRequestRepository;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class UserJoinRequestService {

    private final GroupJoinRequestRepository groupJoinRequestRepository;

    // 가입 신청 대기 중인 그룹 목록 가져오기
    @Transactional(readOnly = true)
    public List<MyJoinRequestResponse> getMyPendingJoinRequests(Long userId) {

        List<GroupJoinRequest> requests =
                groupJoinRequestRepository
                        .findByRequesterIdAndJoinStatusAndGroupDeletedAtIsNullOrderByCreatedAtDesc(
                                userId,
                                JoinStatus.PENDING
                        );

        return requests.stream()
                .map(this::toResponse)
                .toList();

    }

    private MyJoinRequestResponse toResponse(GroupJoinRequest request) {
        StudyGroup group = request.getGroup();

        return new MyJoinRequestResponse(
                group.getId(),
                group.getTitle(),
                group.getDescription(),
                group.getCreatedAt(),
                request.getJoinStatus(),
                request.getCreatedAt(),
                request.getDecidedAt()
        );
    }
}
