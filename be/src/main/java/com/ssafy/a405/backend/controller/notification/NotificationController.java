package com.ssafy.a405.backend.controller.notification;

import com.ssafy.a405.backend.domain.entity.User;
import com.ssafy.a405.backend.dto.response.notification.NotificationResponse;
import com.ssafy.a405.backend.service.notification.NotificationService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.util.List;

@RestController
@RequestMapping("/api/notifications")
@RequiredArgsConstructor
@Slf4j
@Tag(name = "Notification", description = "알림 관련 API")
public class NotificationController {

    private final NotificationService notificationService;
    private final com.ssafy.a405.backend.repository.UserRepository userRepository; // User resolving을 위해 추가

    @Operation(summary = "SSE 구독", description = "알림 수신을 위해 SSE를 구독합니다. (MIME: text/event-stream)")
    @GetMapping(value = "/subscribe", produces = "text/event-stream")
    public SseEmitter subscribe(@AuthenticationPrincipal UserDetails userDetails) {
        Long userId = resolveUserId(userDetails);
        return notificationService.subscribe(userId);
    }

    @Operation(summary = "내 알림 목록 조회", description = "로그인한 사용자의 모든 알림을 최신순으로 조회합니다.")
    @GetMapping
    public ResponseEntity<List<NotificationResponse>> getNotifications(
            @AuthenticationPrincipal UserDetails userDetails) {
        Long userId = resolveUserId(userDetails);
        return ResponseEntity.ok(notificationService.getMyNotifications(userId));
    }

    @Operation(summary = "알림 읽음 처리", description = "특정 알림을 읽음 상태로 변경합니다.")
    @PatchMapping("/{id}")
    public ResponseEntity<Void> markAsRead(@PathVariable Long id, @AuthenticationPrincipal UserDetails userDetails) {
        Long userId = resolveUserId(userDetails);
        notificationService.markAsRead(id, userId);
        return ResponseEntity.ok()
                .header("X-Fix-Applied", "true") // 배포 확인용 헤더
                .build();
    }

    private Long resolveUserId(UserDetails userDetails) {
        if (userDetails == null) {
            throw new IllegalArgumentException("Dosen't have authentication info"); // 적절한 예외 처리 필요
        }
        return userRepository.findByEmail(userDetails.getUsername())
                .map(User::getId)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
    }
}
