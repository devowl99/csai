package com.ssafy.a405.backend.controller.group;

import com.ssafy.a405.backend.dto.request.group.CreateGroupRequest;
import com.ssafy.a405.backend.dto.response.group.GroupPageResponse;
import com.ssafy.a405.backend.repository.UserRepository;
import com.ssafy.a405.backend.service.group.GroupService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/groups")
@Tag(name = "그룹", description = "그룹 생성, 상세 조회, 삭제 API")
public class GroupController {
    private final GroupService groupService;
    private final UserRepository userRepository;

    @PostMapping
    @Operation(summary = "그룹 생성", description = "새로운 스터디 그룹을 생성하고 생성한 유저를 리더로 등록합니다.")
    @ApiResponses(value = {
            @ApiResponse(responseCode = "200", description = "그룹 생성 성공"),
            @ApiResponse(responseCode = "400", description = "입력값 검증 실패")
    })
    public ResponseEntity<CreateGroupResponse> createGroup(
            @Valid @RequestBody CreateGroupRequest request,
            HttpSession session) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        String email = auth.getName(); // 보통 username/email

        Long userId = userRepository.findByEmailAndDeletedAtIsNull(email)
                .orElseThrow(() -> new IllegalArgumentException("사용자를 찾을 수 없습니다."))
                .getId();

        Long groupId = groupService.createGroup(request, userId);
        return ResponseEntity.ok(CreateGroupResponse.of(groupId));
    }

    @GetMapping("/{groupId}")
    @Operation(summary = "그룹 상세 조회", description = "특정 그룹의 상세 정보(멤버 목록, 최근 메모 등)를 조회합니다. 그룹 멤버만 접근 가능합니다.")
    @ApiResponses(value = {
            @ApiResponse(responseCode = "200", description = "조회 성공"),
            @ApiResponse(responseCode = "403", description = "그룹 멤버가 아님"),
            @ApiResponse(responseCode = "404", description = "존재하지 않거나 삭제된 그룹")
    })
    public ResponseEntity<GroupPageResponse> getGroupDetail(
            @PathVariable Long groupId) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        String email = auth.getName();

        Long userId = userRepository.findByEmailAndDeletedAtIsNull(email)
                .orElseThrow(() -> new IllegalArgumentException("사용자를 찾을 수 없습니다."))
                .getId();

        return ResponseEntity.ok(groupService.getGroupPage(groupId, userId));
    }

    @DeleteMapping("/{groupId}")
    @Operation(summary = "그룹 삭제", description = "그룹을 소프트 삭제(종료)합니다. 그룹 리더만 가능합니다.")
    @ApiResponses(value = {
            @ApiResponse(responseCode = "200", description = "삭제 성공"),
            @ApiResponse(responseCode = "403", description = "권한 없음(리더가 아님)"),
            @ApiResponse(responseCode = "404", description = "그룹을 찾을 수 없음")
    })
    public ResponseEntity<Void> deleteGroup(@PathVariable Long groupId) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        String email = auth.getName();

        Long userId = userRepository.findByEmailAndDeletedAtIsNull(email)
                .orElseThrow(() -> new IllegalArgumentException("사용자를 찾을 수 없습니다."))
                .getId();

        groupService.deleteGroup(groupId, userId);
        return ResponseEntity.ok().build();
    }

    @Getter
    @AllArgsConstructor(staticName = "of")
    @Schema(description = "그룹 생성 응답")
    public static class CreateGroupResponse {
        @Schema(description = "생성된 그룹 ID", example = "1")
        private Long groupId;
    }
}
