package com.ssafy.a405.backend.controller.group;

import com.ssafy.a405.backend.dto.request.group.CreateMemoRequest;
import com.ssafy.a405.backend.dto.request.group.UpdateMemoRequest;
import com.ssafy.a405.backend.dto.response.group.MemoListResponse;
import com.ssafy.a405.backend.dto.response.group.MemoResponse;
import com.ssafy.a405.backend.repository.UserRepository;
import com.ssafy.a405.backend.service.group.GroupMemoService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/groups/{groupId}/memos")
public class GroupMemoController {

    private final GroupMemoService groupMemoService;
    private final UserRepository userRepository;

    // 공통: 현재 로그인한 유저 ID 추출
    private Long getCurrentUserId() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        String email = auth.getName();
        return userRepository.findByEmailAndDeletedAtIsNull(email)
                .orElseThrow(() -> new IllegalArgumentException("사용자를 찾을 수 없습니다."))
                .getId();
    }

    @PostMapping
    public ResponseEntity<Long> createMemo(
            @PathVariable Long groupId,
            @Valid @RequestBody CreateMemoRequest request
    ) {
        Long memoId = groupMemoService.createMemo(groupId, getCurrentUserId(), request);
        return ResponseEntity.ok(memoId);
    }

    @GetMapping
    public ResponseEntity<MemoListResponse> getMemoList(
            @PathVariable Long groupId,
            @PageableDefault(size = 10, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable
    ) {
        MemoListResponse response = groupMemoService.getMemoList(groupId, getCurrentUserId(), pageable);
        return ResponseEntity.ok(response);
    }

    @GetMapping("/{memoId}")
    public ResponseEntity<MemoResponse> getMemo(
            @PathVariable Long groupId,
            @PathVariable Long memoId
    ) {
        MemoResponse response = groupMemoService.getMemo(groupId, memoId, getCurrentUserId());
        return ResponseEntity.ok(response);
    }

    @PutMapping("/{memoId}")
    public ResponseEntity<Long> updateMemo(
            @PathVariable Long groupId,
            @PathVariable Long memoId,
            @Valid @RequestBody UpdateMemoRequest request
    ) {
        Long updatedMemoId = groupMemoService.updateMemo(groupId, memoId, getCurrentUserId(), request);
        return ResponseEntity.ok(updatedMemoId);
    }

    @DeleteMapping("/{memoId}")
    public ResponseEntity<Void> deleteMemo(
            @PathVariable Long groupId,
            @PathVariable Long memoId
    ) {
        groupMemoService.deleteMemo(groupId, memoId, getCurrentUserId());
        return ResponseEntity.ok().build();
    }
}
