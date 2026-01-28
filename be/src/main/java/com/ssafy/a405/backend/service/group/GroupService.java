package com.ssafy.a405.backend.service.group;

import com.ssafy.a405.backend.domain.entity.*;
import com.ssafy.a405.backend.domain.enums.GroupRole;
import com.ssafy.a405.backend.dto.request.group.CreateGroupRequest;
import com.ssafy.a405.backend.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashSet;
import java.util.List;
import java.util.Set;

@Service
@RequiredArgsConstructor
@Transactional
public class GroupService {

    private final StudyGroupRepository studyGroupRepository;
    private final GroupMemberRepository groupMemberRepository;
    private final GroupJobMappingRepository groupJobMappingRepository;
    private final UserRepository userRepository;
    private final JobRepository jobRepository;

    /**
     * 그룹 생성
     * - StudyGroup 저장
     * - GroupMember에 리더 등록
     * - GroupJobMapping(직무 다중 선택) 저장
     *
     * @return 생성된 groupId
     */
    public Long createGroup(CreateGroupRequest request, Long leaderUserId) {
        validateCreateRequest(request);

        // 1) 리더 조회
        User leader = userRepository.findById(leaderUserId)
                .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 사용자입니다."));

        // 2) 그룹 생성/저장
        StudyGroup group = StudyGroup.create(
                leader,
                request.getTitle(),
                request.getDescription(),
                request.getMaxMembers()
        );
        StudyGroup savedGroup = studyGroupRepository.save(group);

        // 3) 그룹 멤버에 리더 등록
        GroupMember leaderMember = GroupMember.create(savedGroup, leader, GroupRole.LEADER);
        groupMemberRepository.save(leaderMember);

        // 4) 직무 매핑 저장 (중복 제거)
        Set<Long> uniqueJobIds = new HashSet<>(request.getJobIds());
        for (Long jobId : uniqueJobIds) {
            // 존재하지 않는 jobId면 나중에 flush 시점에 예외가 날 수 있으니,
            // 여기서 존재 검증을 하고 싶으면 findById로 검증하는 방식도 가능
            Job jobRef = jobRepository.getReferenceById(jobId);
            GroupJobMapping mapping = GroupJobMapping.create(savedGroup, jobRef);
            groupJobMappingRepository.save(mapping);
        }

        return savedGroup.getId();
    }

    private void validateCreateRequest(CreateGroupRequest request) {
        if (request == null) throw new IllegalArgumentException("요청이 비었습니다.");

        if (request.getTitle() == null || request.getTitle().trim().isEmpty()) {
            throw new IllegalArgumentException("그룹 제목은 필수입니다.");
        }

        List<Long> jobIds = request.getJobIds();
        if (jobIds == null || jobIds.isEmpty()) {
            throw new IllegalArgumentException("직무는 최소 1개 이상 선택해야 합니다.");
        }

        Integer maxMembers = request.getMaxMembers();
        if (maxMembers == null || maxMembers < 2) {
            throw new IllegalArgumentException("최대 인원은 2 이상이어야 합니다.");
        }
    }
}
