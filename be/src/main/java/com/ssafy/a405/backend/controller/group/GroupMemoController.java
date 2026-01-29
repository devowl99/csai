package com.ssafy.a405.backend.controller.group;

import com.ssafy.a405.backend.dto.request.group.CreateMemoRequest;
import com.ssafy.a405.backend.dto.request.group.UpdateMemoRequest;
import com.ssafy.a405.backend.dto.response.group.MemoListResponse;
import com.ssafy.a405.backend.dto.response.group.MemoResponse;
import com.ssafy.a405.backend.repository.UserRepository;
import com.ssafy.a405.backend.service.group.GroupMemoService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springdoc.core.annotations.ParameterObject;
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
@Tag(name = "그룹 메모", description = "그룹 내부 메모 CRUD API")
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
        @Operation(summary = "메모 생성", description = "그룹 내에 새로운 메모를 작성합니다. 그룹 멤버만 가능합니다.")
        @ApiResponses(value = {
                        @ApiResponse(responseCode = "200", description = "메모 생성 성공"),
                        @ApiResponse(responseCode = "403", description = "그룹 멤버가 아님"),
                        @ApiResponse(responseCode = "404", description = "그룹을 찾을 수 없음")
        })
        public ResponseEntity<Long> createMemo(
                        @Parameter(description = "그룹 ID", example = "1") @PathVariable Long groupId,
                        @Valid @RequestBody CreateMemoRequest request) {
                Long memoId = groupMemoService.createMemo(groupId, getCurrentUserId(), request);
                return ResponseEntity.ok(memoId);
        }

        @GetMapping
        @Operation(summary = "메모 목록 조회", description = "그룹 내의 메모 목록을 페이징하여 조회합니다. 그룹 멤버만 가능합니다.")
        @ApiResponses(value = {
                        @ApiResponse(responseCode = "200", description = "조회 성공"),
                        @ApiResponse(responseCode = "403", description = "그룹 멤버가 아님")
        })
        public ResponseEntity<MemoListResponse> getMemoList(
                        @Parameter(description = "그룹 ID", example = "1") @PathVariable Long groupId,
                        @ParameterObject @PageableDefault(size = 10, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable) {
                MemoListResponse response = groupMemoService.getMemoList(groupId, getCurrentUserId(), pageable);
                return ResponseEntity.ok(response);
        }

        @GetMapping("/{memoId}")
        @Operation(summary = "메모 상세 조회", description = "특정 메모의 상세 내용을 조회합니다. 그룹 멤버만 가능합니다.")
        @ApiResponses(value = {
                        @ApiResponse(responseCode = "200", description = "조회 성공"),
                        @ApiResponse(responseCode = "403", description = "그룹 멤버가 아님"),
                        @ApiResponse(responseCode = "404", description = "메모를 찾을 수 없음")
        })
        public ResponseEntity<MemoResponse> getMemo(
                        @Parameter(description = "그룹 ID", example = "1") @PathVariable Long groupId,
                        @Parameter(description = "메모 ID", example = "1") @PathVariable Long memoId) {
                MemoResponse response = groupMemoService.getMemo(groupId, memoId, getCurrentUserId());
                return ResponseEntity.ok(response);
        }

        @PutMapping("/{memoId}")
        @Operation(summary = "메모 수정", description = "메모 내용을 수정합니다. 작성자 본인만 가능합니다.")
        @ApiResponses(value = {
                        @ApiResponse(responseCode = "200", description = "수정 성공"),
                        @ApiResponse(responseCode = "403", description = "작성자가 아님"),
                        @ApiResponse(responseCode = "404", description = "메모를 찾을 수 없음")
        })
        public ResponseEntity<Long> updateMemo(
                        @Parameter(description = "그룹 ID", example = "1") @PathVariable Long groupId,
                        @Parameter(description = "메모 ID", example = "1") @PathVariable Long memoId,
                        @Valid @RequestBody UpdateMemoRequest request) {
                Long updatedMemoId = groupMemoService.updateMemo(groupId, memoId, getCurrentUserId(), request);
                return ResponseEntity.ok(updatedMemoId);
        }

        @DeleteMapping("/{memoId}")
        @Operation(summary = "메모 삭제", description = "메모를 삭제합니다. 작성자 본인만 가능합니다.")
        @ApiResponses(value = {
                        @ApiResponse(responseCode = "200", description = "삭제 성공"),
                        @ApiResponse(responseCode = "403", description = "작성자가 아님"),
                        @ApiResponse(responseCode = "404", description = "메모를 찾을 수 없음")
        })
        public ResponseEntity<Void> deleteMemo(
                        @Parameter(description = "그룹 ID", example = "1") @PathVariable Long groupId,
                        @Parameter(description = "메모 ID", example = "1") @PathVariable Long memoId) {
                groupMemoService.deleteMemo(groupId, memoId, getCurrentUserId());
                return ResponseEntity.ok().build();
        }
}
