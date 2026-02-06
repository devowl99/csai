package com.ssafy.a405.backend.service.user;

import com.ssafy.a405.backend.domain.entity.GroupJobMapping;
import com.ssafy.a405.backend.domain.entity.GroupMember;
import com.ssafy.a405.backend.domain.entity.StudyGroup;
import com.ssafy.a405.backend.domain.enums.GroupRole;
import com.ssafy.a405.backend.domain.enums.SessionStatus;
import com.ssafy.a405.backend.dto.response.user.MyGroupResponse;
import com.ssafy.a405.backend.repository.GroupJobMappingRepository;
import com.ssafy.a405.backend.repository.GroupMemberRepository;
import com.ssafy.a405.backend.repository.VideoSessionRepository;
import org.springframework.transaction.annotation.Transactional;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class UserGroupService {

    private final GroupMemberRepository groupMemberRepository;
    private final VideoSessionRepository videoSessionRepository;
    private final GroupJobMappingRepository groupJobMappingRepository;

    // 내가 가입한 그룹 목록 읽어오기
    @Transactional(readOnly = true)
    public List<MyGroupResponse> getMyGroups(Long userId) {

        List<GroupMember> mappings =
                groupMemberRepository.findByUserIdOrderByJoinedAtDesc(userId);

        List<StudyGroup> groups = mappings.stream()
                .map(GroupMember::getGroup)
                .toList();

        if (groups.isEmpty()) {
            return List.of();
        }

        // N+1 방지: 벌크 조회로 jobTags 가져오기
        List<Long> groupIds = groups.stream().map(StudyGroup::getId).toList();
        List<GroupJobMapping> jobMappings = groupJobMappingRepository.findAllByGroupIdsWithJob(groupIds);
        Map<Long, List<String>> jobTagsMap = jobMappings.stream()
                .collect(Collectors.groupingBy(
                        m -> m.getGroup().getId(),
                        Collectors.mapping(m -> m.getJob().getJobName(), Collectors.toList())));

        return groups.stream()
                .map(group -> toResponse(group, userId, jobTagsMap.getOrDefault(group.getId(), List.of())))
                .toList();
    }

    private MyGroupResponse toResponse(StudyGroup group, Long userId, List<String> jobTags) {

        long memberCnt = groupMemberRepository.countByGroupId(group.getId());
        boolean isLeader = groupMemberRepository.existsByGroupIdAndUserIdAndRole(group.getId(), userId, GroupRole.LEADER);
        
        // 활성 세션 여부 확인 (READY, LIVE 상태)
        List<SessionStatus> activeStatuses = List.of(SessionStatus.READY, SessionStatus.LIVE);
        boolean hasActiveSession = videoSessionRepository.existsByGroup_IdAndSessionStatusIn(group.getId(), activeStatuses);

        // 디버깅: 삭제된 그룹도 포함되는지 확인
        System.out.println("[UserGroupService] Group ID: " + group.getId() + ", Title: " + group.getTitle() + ", deletedAt: " + group.getDeletedAt());

        // 중복 제거 (정의서 정책)
        List<String> distinctJobTags = jobTags.stream().distinct().toList();

        return new MyGroupResponse(
                group.getId(),
                group.getTitle(),
                group.getDescription(),
                group.getCreatedAt(),
                group.getDeletedAt(),
                memberCnt,
                group.getMaxMembers(),
                isLeader,
                hasActiveSession,
                distinctJobTags
        );
    }


}
