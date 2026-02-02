package com.ssafy.a405.backend.controller.user;

import com.ssafy.a405.backend.domain.entity.User;
import com.ssafy.a405.backend.dto.request.user.UserNicknameUpdateRequest;
import com.ssafy.a405.backend.dto.request.user.UserWithdrawRequest;
import com.ssafy.a405.backend.dto.response.report.MySavedReportResponse;
import com.ssafy.a405.backend.dto.response.user.MyGroupResponse;
import com.ssafy.a405.backend.dto.response.user.MyJoinRequestResponse;
import com.ssafy.a405.backend.repository.UserRepository;
import com.ssafy.a405.backend.service.report.ReportService;
import com.ssafy.a405.backend.service.user.UserGroupService;
import com.ssafy.a405.backend.service.user.UserJoinRequestService;
import com.ssafy.a405.backend.service.user.UserService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RequiredArgsConstructor
@Tag(name = "마이페이지", description = "회원 정보 조회 및 수정 API")
@RestController
@RequestMapping("/api/users")
public class UserController {

    private final UserService userService;
    private final UserRepository userRepository;
    private final UserJoinRequestService userJoinRequestService;
    private final UserGroupService userGroupService;
    private final ReportService reportService;

    // 회원 정보 수정 (닉네임 변경)
    @PatchMapping("/me")
    @Operation(summary = "닉네임 수정", description = "현재 로그인한 사용자의 닉네임을 수정합니다.")
    @ApiResponses(value = {
            @ApiResponse(responseCode = "204", description = "닉네임 수정 성공"),
            @ApiResponse(responseCode = "401", description = "인증되지 않은 사용자"),
            @ApiResponse(responseCode = "404", description = "사용자를 찾을 수 없음")
    })
    public ResponseEntity<Void> updateNickname(
            @Valid @RequestBody UserNicknameUpdateRequest request
    ) {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();

        if (authentication == null || !authentication.isAuthenticated()) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        String email = authentication.getName();

        User user = userRepository.findByEmailAndDeletedAtIsNull(email)
                .orElseThrow(() -> new IllegalArgumentException("사용자를 찾을 수 없습니다."));

        userService.updateNickname(user.getId(), request.nickname());

        return ResponseEntity.noContent().build();
    }

    // 회원 탈퇴
    @DeleteMapping("/me")
    @Operation(
            summary = "회원 탈퇴",
            description = "현재 로그인한 사용자를 탈퇴 처리합니다."
    )
    @ApiResponses(value = {
            @ApiResponse(responseCode = "204", description = "회원 탈퇴 성공"),
            @ApiResponse(responseCode = "401", description = "인증되지 않은 사용자"),
            @ApiResponse(responseCode = "404", description = "사용자를 찾을 수 없음")
    })
    public ResponseEntity<Void> withdraw(
            @RequestBody(required = false)UserWithdrawRequest request,
            HttpServletRequest httpServletRequest
    ) {
        Authentication authentication =
                SecurityContextHolder.getContext().getAuthentication();

        if (authentication == null || !authentication.isAuthenticated()) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        String email = authentication.getName();

        User user = userRepository.findByEmailAndDeletedAtIsNull(email)
                .orElseThrow(() -> new IllegalArgumentException("사용자를 찾을 수 없습니다."));

        // 탈퇴 처리
        userService.withdraw(user.getId());

        // AuthController logout 로직과 동일하게 세션 정리
        SecurityContextHolder.clearContext();

        HttpSession session = httpServletRequest.getSession(false);
        if (session != null) session.invalidate();

        return ResponseEntity.noContent().build();
    }

    // 가입한 그룹 목록 조회
    @GetMapping("/me/groups")
    @Operation(
            summary = "내가 가입한 그룹 목록 조회",
            description = "현재 로그인한 사용자가 가입한 그룹 목록을 조회합니다. 종료된 그룹도 함께 반환됩니다."
    )
    @ApiResponses(value = {
            @ApiResponse(responseCode = "200", description = "그룹 목록 조회 성공"),
            @ApiResponse(responseCode = "401", description = "인증되지 않은 사용자"),
            @ApiResponse(responseCode = "404", description = "사용자를 찾을 수 없음")
    })
    public ResponseEntity<List<MyGroupResponse>> getMyGroups() {

        Authentication authentication =
                SecurityContextHolder.getContext().getAuthentication();

        if (authentication == null || !authentication.isAuthenticated()) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        String email = authentication.getName();

        User user = userRepository.findByEmailAndDeletedAtIsNull(email)
                .orElseThrow(() -> new IllegalArgumentException("사용자를 찾을 수 없습니다."));

        List<MyGroupResponse> response = userGroupService.getMyGroups(user.getId());

        return ResponseEntity.ok(response);
    }

    // 가입 신청 대기 중인 그룹 조회
    @GetMapping("/me/join-requests")
    @Operation(
            summary = "내가 가입 신청한 그룹 목록 조회",
            description = "현재 로그인한 사용자가 가입 신청한 그룹(PENDING 상태) 목록을 조회합니다."
    )
    @ApiResponses(value = {
            @ApiResponse(responseCode = "200", description = "가입 신청 목록 조회 성공"),
            @ApiResponse(responseCode = "401", description = "인증되지 않은 사용자"),
            @ApiResponse(responseCode = "404", description = "사용자를 찾을 수 없음")
    })
    public ResponseEntity<List<MyJoinRequestResponse>> getMyJoinRequests() {
        Authentication authentication =
                SecurityContextHolder.getContext().getAuthentication();

        if (authentication == null || !authentication.isAuthenticated()) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        String email = authentication.getName();

        User user = userRepository.findByEmailAndDeletedAtIsNull(email)
                .orElseThrow(() -> new IllegalArgumentException("사용자를 찾을 수 없습니다."));

        List<MyJoinRequestResponse> response
                = userJoinRequestService.getMyPendingJoinRequests(user.getId());

        return ResponseEntity.ok(response);
    }

    // 저장한 보고서 조회
    @GetMapping("/me/reports")
    @Operation(
            summary = "내가 저장한 보고서 목록 조회",
            description = "현재 로그인한 사용자가 저장한 보고서를 조회합니다. groupId로 필터링할 수 있습니다."
    )
    @ApiResponses(value = {
            @ApiResponse(responseCode = "200", description = "저장된 보고서 목록 조회 성공"),
            @ApiResponse(responseCode = "401", description = "인증되지 않은 사용자"),
            @ApiResponse(responseCode = "404", description = "사용자를 찾을 수 없음")
    })
    public ResponseEntity<List<MySavedReportResponse>> getMySavedReports(
            @RequestParam(required = false) Long groupId
    ) {
        Authentication authentication =
                SecurityContextHolder.getContext().getAuthentication();

        if (authentication == null || !authentication.isAuthenticated()) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        String email = authentication.getName();

        User user = userRepository.findByEmailAndDeletedAtIsNull(email)
                .orElseThrow(() -> new IllegalArgumentException("사용자를 찾을 수 없습니다."));

        List<MySavedReportResponse> response
                = reportService.getMySavedReports(user.getId(), groupId);

        return ResponseEntity.ok(response);
    }

}
