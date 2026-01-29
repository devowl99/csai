package com.ssafy.a405.backend.service.group;

import com.ssafy.a405.backend.domain.entity.GroupMember;
import com.ssafy.a405.backend.domain.entity.GroupMemo;
import com.ssafy.a405.backend.domain.enums.GroupRole;
import com.ssafy.a405.backend.repository.GroupMemberRepository;
import com.ssafy.a405.backend.repository.GroupMemoRepository;
import com.ssafy.a405.backend.repository.StudyGroupRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class GroupAuthorizationService {

    private final GroupMemberRepository groupMemberRepository;
    private final GroupMemoRepository groupMemoRepository;
    private final StudyGroupRepository studyGroupRepository;

    // 그룹 멤버인지 확인(그룹 상세 조회, 메모 목록/생성용)
    public void assertMember(Long groupId, Long userId) {
        // 1) 그룹 활성 확인
        boolean isActive = studyGroupRepository.existsByIdAndDeletedAtIsNull(groupId);
        if (!isActive) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "삭제되었거나 존재하지 않는 그룹입니다.");
        }

        // 2) 그룹이 있다면, 멤버인지 확인
        boolean isMember = groupMemberRepository.existsByGroup_IdAndUser_Id(groupId, userId);
        if (!isMember) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "그룹 멤버만 접근할 수 있습니다.");
        }
    }

    // 그룹의 리더인지 확인(그룹 수정/삭제용)
    public void assertLeader(Long groupId, Long userId) {
        GroupMember member = groupMemberRepository
                .findByGroup_IdAndUser_Id(groupId, userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "그룹 멤버만 접근할 수 있습니다."));

        if (member.getRole() != GroupRole.LEADER) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "그룹 리더만 수행할 수 있습니다.");
        }
    }

    // 메모 작성자인지 확인(메모 수정/삭제용)
    public void assertMemoOwner(Long memoId, Long userId) {
        GroupMemo memo = groupMemoRepository.findByIdWithAuthor(memoId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "메모를 찾을 수 없습니다."));

        if (!memo.getAuthor().getId().equals(userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "메모 작성자만 수정/삭제할 수 있습니다.");
        }
    }
}
