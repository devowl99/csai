package com.ssafy.a405.backend.controller.group;

import com.ssafy.a405.backend.dto.request.group.CreateGroupRequest;
import com.ssafy.a405.backend.dto.response.group.GroupPageResponse;
import com.ssafy.a405.backend.dto.response.group.GroupSummaryResponse;
import com.ssafy.a405.backend.repository.UserRepository;
import com.ssafy.a405.backend.service.group.GroupService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.RequiredArgsConstructor;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/groups")
@Tag(name = "그룹", description = "그룹 생성, 목록 조회, 상세 조회, 삭제 API")
public class GroupController {
        private final GroupService groupService;
        private final UserRepository userRepository;

        @GetMapping("/preview")
        @Operation(summary = "메인 페이지 그룹 미리보기", description = "최신 생성된 그룹 6개를 조회합니다. 비로그인도 접근 가능합니다.")
        public ResponseEntity<List<GroupSummaryResponse>> getGroupPreview() {
                return ResponseEntity.ok(groupService.getGroupPreview());
        }

        @GetMapping("/my")
        @Operation(summary = "내가 참여한 그룹 목록 조회", description = "현재 로그인한 사용자가 멤버로 속한 그룹 목록을 조회합니다.")
        public ResponseEntity<List<GroupSummaryResponse>> getUserGroups() {
                Long userId = getCurrentUserId();
                return ResponseEntity.ok(groupService.getUserGroups(userId));
        }

        @GetMapping
        @Operation(summary = "그룹 목록 조회(로비)", description = "필터링 및 페이징을 지원하는 그룹 목록 조회 API입니다. 비로그인도 접근 가능합니다.")
        public ResponseEntity<Page<GroupSummaryResponse>> getGroupList(
                        @Parameter(description = "대분류") @RequestParam(required = false) String high,
                        @Parameter(description = "중분류") @RequestParam(required = false) String mid,
                        @Parameter(description = "소분류") @RequestParam(required = false) String low,
                        @Parameter(description = "직무 식별자(jobId)") @RequestParam(required = false) Long jobId,
                        @ParameterObject @PageableDefault(size = 6) Pageable pageable) {
                return ResponseEntity.ok(groupService.getGroupList(high, mid, low, jobId, pageable));
        }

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

        @GetMapping("/{groupId}/reports")
        @Operation(summary = "그룹 AI 분석 보고서 전체 목록 조회", description = "해당 그룹의 종료된 세션에 대한 AI 분석 보고서 목록을 페이징하여 조회합니다. 그룹 멤버만 가능합니다.")
        public ResponseEntity<Page<GroupPageResponse.ReportSummary>> getGroupReports(
                        @PathVariable Long groupId,
                        @ParameterObject @PageableDefault(size = 10) Pageable pageable) {

                Long userId = getCurrentUserId();
                return ResponseEntity.ok(groupService.getGroupReports(groupId, userId, pageable));
        }

        @PostMapping("/{groupId}/join")
        @Operation(summary = "그룹 가입 신청", description = "특정 그룹에 가입을 신청합니다. 모임장에게 알림이 전송됩니다.")
        public ResponseEntity<Void> requestJoin(@PathVariable Long groupId) {
                Long userId = getCurrentUserId();
                groupService.requestJoin(groupId, userId);
                return ResponseEntity.ok().build();
        }

        @PatchMapping("/{groupId}/requests/{requestId}/approve")
        @Operation(summary = "가입 신청 승인", description = "대기 중인 가입 신청을 승인합니다. 신청자에게 알림이 전송됩니다. 모임장만 가능합니다.")
        public ResponseEntity<Void> approveJoinRequest(
                        @PathVariable Long groupId,
                        @PathVariable Long requestId) {
                Long userId = getCurrentUserId();
                groupService.approveJoinRequest(requestId, userId);
                return ResponseEntity.ok().build();
        }

        @PatchMapping("/{groupId}/requests/{requestId}/reject")
        @Operation(summary = "가입 신청 거절", description = "대기 중인 가입 신청을 거절합니다. 신청자에게 알림이 전송됩니다. 모임장만 가능합니다.")
        public ResponseEntity<Void> rejectJoinRequest(
                        @PathVariable Long groupId,
                        @PathVariable Long requestId) {
                Long userId = getCurrentUserId();
                groupService.rejectJoinRequest(requestId, userId);
                return ResponseEntity.ok().build();
        }

        @PostMapping("/{groupId}/leave")
        @Operation(summary = "그룹 탈퇴", description = "가입된 그룹에서 탈퇴합니다. 그룹 리더는 탈퇴할 수 없습니다.")
        @ApiResponses(value = {
                        @ApiResponse(responseCode = "200", description = "탈퇴 성공"),
                        @ApiResponse(responseCode = "400", description = "그룹 멤버가 아니거나 리더인 경우"),
                        @ApiResponse(responseCode = "404", description = "그룹을 찾을 수 없음")
        })
        public ResponseEntity<Void> leaveGroup(@PathVariable Long groupId) {
                Long userId = getCurrentUserId();
                groupService.leaveGroup(groupId, userId);
                return ResponseEntity.ok().build();
        }

        private Long getCurrentUserId() {
                Authentication auth = SecurityContextHolder.getContext().getAuthentication();
                if (auth == null || !auth.isAuthenticated()) {
                        throw new IllegalArgumentException("인증 정보가 없습니다.");
                }
                return userRepository.findByEmailAndDeletedAtIsNull(auth.getName())
                                .orElseThrow(() -> new IllegalArgumentException("사용자를 찾을 수 없습니다."))
                                .getId();
        }

        @Getter
        @AllArgsConstructor(staticName = "of")
        @Schema(description = "그룹 생성 응답")
        public static class CreateGroupResponse {
                @Schema(description = "생성된 그룹 ID", example = "1")
                private Long groupId;
        }
}
