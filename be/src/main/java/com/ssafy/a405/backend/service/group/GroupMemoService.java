package com.ssafy.a405.backend.service.group;

import com.ssafy.a405.backend.domain.entity.GroupMemo;
import com.ssafy.a405.backend.domain.entity.StudyGroup;
import com.ssafy.a405.backend.domain.entity.User;
import com.ssafy.a405.backend.dto.request.group.CreateMemoRequest;
import com.ssafy.a405.backend.dto.request.group.UpdateMemoRequest;
import com.ssafy.a405.backend.dto.response.group.MemoListResponse;
import com.ssafy.a405.backend.dto.response.group.MemoResponse;
import com.ssafy.a405.backend.repository.GroupMemoRepository;
import com.ssafy.a405.backend.repository.StudyGroupRepository;
import com.ssafy.a405.backend.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional
public class GroupMemoService {

    private final GroupMemoRepository groupMemoRepository;
    private final StudyGroupRepository studyGroupRepository;
    private final UserRepository userRepository;
    private final GroupAuthorizationService groupAuthorizationService;

    // 메모 생성
    public Long createMemo(Long groupId, Long userId, CreateMemoRequest request) {
        // 1) 멤버 권한 확인
        groupAuthorizationService.assertMember(groupId, userId);

        // 2) 엔티티 조회
        StudyGroup group = studyGroupRepository.findById(groupId)
                .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 그룹입니다.")); // 이미 assertMember에서 검증되긴 함
        User author = userRepository.getReferenceById(userId);

        // 3) 메모 생성 및 저장
        GroupMemo memo = GroupMemo.create(group, author, request.getContent());
        GroupMemo savedMemo = groupMemoRepository.save(memo);

        return savedMemo.getId();
    }

    // 메모 목록 조회 (페이징)
    @Transactional(readOnly = true)
    public MemoListResponse getMemoList(Long groupId, Long userId, Pageable pageable) {
        // 1) 멤버 권한 확인
        groupAuthorizationService.assertMember(groupId, userId);

        // 2) 목록 조회
        Page<GroupMemo> memoPage = groupMemoRepository.findByGroup_Id(groupId, pageable);

        // 3) DTO 변환
        Page<MemoResponse> responsePage = memoPage.map(memo -> MemoResponse.from(memo, userId));

        return MemoListResponse.from(responsePage);
    }

    // 메모 상세 조회
    @Transactional(readOnly = true)
    public MemoResponse getMemo(Long groupId, Long memoId, Long userId) {
        // 1) 멤버 권한 확인
        groupAuthorizationService.assertMember(groupId, userId);

        // 2) 메모 조회 (작성자 fetch)
        GroupMemo memo = groupMemoRepository.findByIdWithAuthor(memoId)
                .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 메모입니다."));

        // 3) 그룹 일치 확인 (다른 그룹의 메모를 조회하려는 시도 방지)
        if (!memo.getGroup().getId().equals(groupId)) {
            throw new IllegalArgumentException("해당 그룹의 메모가 아닙니다.");
        }

        return MemoResponse.from(memo, userId);
    }

    // 메모 수정
    public Long updateMemo(Long groupId, Long memoId, Long userId, UpdateMemoRequest request) {
        // 1) 멤버 권한 확인
        groupAuthorizationService.assertMember(groupId, userId);

        // 2) 작성자 권한 확인 및 조회
        groupAuthorizationService.assertMemoOwner(memoId, userId);
        GroupMemo memo = groupMemoRepository.findById(memoId)
                .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 메모입니다."));
        
        // 3) 그룹 일치 확인
        if (!memo.getGroup().getId().equals(groupId)) {
             throw new IllegalArgumentException("해당 그룹의 메모가 아닙니다.");
        }

        // 4) 내용 수정
        memo.updateContent(request.getContent());

        return memo.getId();
    }

    // 메모 삭제
    public void deleteMemo(Long groupId, Long memoId, Long userId) {
        // 1) 멤버 권한 확인
        groupAuthorizationService.assertMember(groupId, userId);

        // 2) 작성자 권한 확인
        groupAuthorizationService.assertMemoOwner(memoId, userId);
        GroupMemo memo = groupMemoRepository.findById(memoId)
                 .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 메모입니다."));
        
         // 3) 그룹 일치 확인
        if (!memo.getGroup().getId().equals(groupId)) {
             throw new IllegalArgumentException("해당 그룹의 메모가 아닙니다.");
        }

        // 4) 삭제
        groupMemoRepository.delete(memo);
    }
}
