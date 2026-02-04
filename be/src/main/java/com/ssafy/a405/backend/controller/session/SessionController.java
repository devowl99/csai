package com.ssafy.a405.backend.controller.session;

import com.ssafy.a405.backend.domain.entity.User;
import com.ssafy.a405.backend.dto.response.session.ActiveSessionResponse;
import com.ssafy.a405.backend.dto.response.session.EndSessionResponse;
import com.ssafy.a405.backend.dto.response.session.StartSessionResponse;
import com.ssafy.a405.backend.repository.UserRepository;
import com.ssafy.a405.backend.service.session.SessionService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api/groups/{groupId}/sessions")
@RequiredArgsConstructor
@Tag(name = "세션", description = "세션 시작, 조회, 종료 API")
public class SessionController {

    private final SessionService sessionService;
    private final UserRepository userRepository;

    @PostMapping("/start")
    @Operation(summary = "세션 시작", description = "그룹의 새 세션을 시작합니다. 그룹원 누구나 가능합니다. 이미 활성 세션이 있으면 에러가 발생합니다.")
    @ApiResponses(value = {
            @ApiResponse(responseCode = "200", description = "세션 시작 성공"),
            @ApiResponse(responseCode = "400", description = "이미 활성 세션이 존재하거나 잘못된 요청"),
            @ApiResponse(responseCode = "403", description = "그룹 멤버가 아님"),
            @ApiResponse(responseCode = "404", description = "그룹 또는 사용자를 찾을 수 없음")
    })
    public ResponseEntity<?> startSession(
            @Parameter(description = "그룹 ID", example = "1") @PathVariable Long groupId) {
        try {
            Long userId = getCurrentUserId();

            StartSessionResponse response = sessionService.startSession(groupId, userId);
            return ResponseEntity.ok(response);

        } catch (IllegalStateException e) {
            // 이미 활성 세션이 존재하는 경우
            Map<String, Object> error = Map.of(
                    "success", false,
                    "message", e.getMessage()
            );
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(error);
        } catch (IllegalArgumentException e) {
            Map<String, Object> error = Map.of(
                    "success", false,
                    "message", e.getMessage()
            );
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(error);
        } catch (org.springframework.web.server.ResponseStatusException e) {
            // GroupAuthorizationService에서 발생한 권한 에러
            return ResponseEntity.status(e.getStatusCode()).body(Map.of(
                    "success", false,
                    "message", e.getReason()
            ));
        } catch (Exception e) {
            Map<String, Object> error = Map.of(
                    "success", false,
                    "message", "세션 시작 중 오류가 발생했습니다."
            );
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(error);
        }
    }

    @GetMapping("/active")
    @Operation(summary = "활성 세션 조회", description = "그룹의 활성 세션(READY, LIVE 상태)을 조회합니다. 그룹원만 접근 가능합니다. 활성 세션이 없으면 null을 반환합니다.")
    @ApiResponses(value = {
            @ApiResponse(responseCode = "200", description = "조회 성공 (활성 세션이 없으면 null)"),
            @ApiResponse(responseCode = "403", description = "그룹 멤버가 아님"),
            @ApiResponse(responseCode = "404", description = "그룹 또는 사용자를 찾을 수 없음")
    })
    public ResponseEntity<?> getActiveSession(
            @Parameter(description = "그룹 ID", example = "1") @PathVariable Long groupId) {
        try {
            Long userId = getCurrentUserId();

            ActiveSessionResponse response = sessionService.getActiveSession(groupId, userId);
            
            if (response == null) {
                return ResponseEntity.ok(Map.of("activeSession", null));
            }
            
            return ResponseEntity.ok(response);

        } catch (IllegalArgumentException e) {
            Map<String, Object> error = Map.of(
                    "success", false,
                    "message", e.getMessage()
            );
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(error);
        } catch (org.springframework.web.server.ResponseStatusException e) {
            // GroupAuthorizationService에서 발생한 권한 에러
            return ResponseEntity.status(e.getStatusCode()).body(Map.of(
                    "success", false,
                    "message", e.getReason()
            ));
        } catch (Exception e) {
            Map<String, Object> error = Map.of(
                    "success", false,
                    "message", "활성 세션 조회 중 오류가 발생했습니다."
            );
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(error);
        }
    }

    @DeleteMapping("/{sessionId}/end")
    @Operation(summary = "세션 종료", description = "세션을 종료합니다. 세션 호스트(생성자)만 가능합니다.")
    @ApiResponses(value = {
            @ApiResponse(responseCode = "200", description = "세션 종료 성공"),
            @ApiResponse(responseCode = "400", description = "이미 종료된 세션이거나 잘못된 요청"),
            @ApiResponse(responseCode = "403", description = "세션 호스트가 아님"),
            @ApiResponse(responseCode = "404", description = "세션 또는 사용자를 찾을 수 없음")
    })
    public ResponseEntity<?> endSession(
            @Parameter(description = "그룹 ID", example = "1") @PathVariable Long groupId,
            @Parameter(description = "세션 ID", example = "123") @PathVariable Long sessionId) {
        try {
            Long userId = getCurrentUserId();

            EndSessionResponse response = sessionService.endSession(sessionId, userId);
            return ResponseEntity.ok(response);

        } catch (IllegalArgumentException e) {
            Map<String, Object> error = Map.of(
                    "success", false,
                    "message", e.getMessage()
            );
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(error);
        } catch (IllegalStateException e) {
            // 이미 종료된 세션
            Map<String, Object> error = Map.of(
                    "success", false,
                    "message", e.getMessage()
            );
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(error);
        } catch (Exception e) {
            Map<String, Object> error = Map.of(
                    "success", false,
                    "message", "세션 종료 중 오류가 발생했습니다."
            );
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(error);
        }
    }

    /**
     * 현재 인증된 사용자의 ID를 가져옵니다.
     */
    private Long getCurrentUserId() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated()) {
            throw new IllegalArgumentException("인증되지 않은 사용자입니다.");
        }

        String email = auth.getName();
        Optional<User> userOptional = userRepository.findByEmailAndDeletedAtIsNull(email);

        if (userOptional.isEmpty()) {
            throw new IllegalArgumentException("사용자를 찾을 수 없습니다.");
        }

        return userOptional.get().getId();
    }
}
