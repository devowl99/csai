package com.ssafy.a405.backend.service.user;

import com.ssafy.a405.backend.domain.entity.GroupMember;
import com.ssafy.a405.backend.domain.entity.StudyGroup;
import com.ssafy.a405.backend.domain.enums.GroupRole;
import com.ssafy.a405.backend.dto.response.user.MyGroupResponse;
import com.ssafy.a405.backend.repository.GroupMemberRepository;
import org.springframework.transaction.annotation.Transactional;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
@RequiredArgsConstructor
public class UserGroupService {

    private final GroupMemberRepository groupMemberRepository;

    // 내가 가입한 그룹 목록 읽어오기
    @Transactional(readOnly = true)
    public List<MyGroupResponse> getMyGroups(Long userId) {

        List<GroupMember> mappings =
                groupMemberRepository.findByUserIdOrderByJoinedAtDesc(userId);

        return mappings.stream()
                .map(GroupMember::getGroup)
                .map(group -> toResponse(group, userId))
                .toList();
    }

    private MyGroupResponse toResponse(StudyGroup group, Long userId) {

        long memberCnt = groupMemberRepository.countByGroupId(group.getId());
        boolean isLeader = groupMemberRepository.existsByGroupIdAndUserIdAndRole(group.getId(), userId, GroupRole.LEADER);

        return new MyGroupResponse(
                group.getTitle(),
                group.getDescription(),
                group.getCreatedAt(),
                group.getDeletedAt(),
                memberCnt,
                isLeader
        );
    }


}
