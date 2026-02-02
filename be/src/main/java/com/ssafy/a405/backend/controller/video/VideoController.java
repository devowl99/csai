package com.ssafy.a405.backend.controller.video;

import com.ssafy.a405.backend.domain.entity.User;
import com.ssafy.a405.backend.dto.request.video.VideoTokenRequest;
import com.ssafy.a405.backend.dto.response.video.VideoTokenResponse;
import com.ssafy.a405.backend.repository.UserRepository;
import com.ssafy.a405.backend.service.video.VideoTokenService;
import io.swagger.v3.oas.annotations.Operation;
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
@RequestMapping("/api/video")
@RequiredArgsConstructor
@Tag(name = "화상회의", description = "화상회의 토큰 발급 API")
public class VideoController {

    private final VideoTokenService videoTokenService;
    private final UserRepository userRepository;

    @PostMapping("/token")
    @Operation(summary = "화상회의 토큰 발급", description = "세션에 참여한 사용자에게 LiveKit Access Token을 발급합니다.")
    @ApiResponses(value = {
        @ApiResponse(responseCode = "200", description = "토큰 발급 성공"),
        @ApiResponse(responseCode = "400", description = "세션에 참여하지 않음 또는 잘못된 요청"),
        @ApiResponse(responseCode = "401", description = "인증되지 않은 사용자"),
        @ApiResponse(responseCode = "404", description = "사용자를 찾을 수 없음")
    })
    public ResponseEntity<?> getToken(@RequestBody VideoTokenRequest request) {
        try {
            // 현재 인증된 사용자 정보 가져오기
            Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
            
            if (authentication == null || !authentication.isAuthenticated()) {
                Map<String, Object> error = Map.of(
                    "success", false,
                    "message", "인증되지 않은 사용자입니다."
                );
                return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(error);
            }
            
            String email = authentication.getName(); // 이메일
            
            // 사용자 정보 조회
            Optional<User> userOptional = userRepository.findByEmailAndDeletedAtIsNull(email);
            
            if (userOptional.isEmpty()) {
                Map<String, Object> error = Map.of(
                    "success", false,
                    "message", "사용자를 찾을 수 없습니다."
                );
                return ResponseEntity.status(HttpStatus.NOT_FOUND).body(error);
            }
            
            User user = userOptional.get();
            Long userId = user.getId();
            
            // 토큰 생성
            VideoTokenResponse response = videoTokenService.generateToken(request.getSessionId(), userId);
            
            return ResponseEntity.ok(response);
            
        } catch (IllegalArgumentException e) {
            // 세션 참여 안 함, 사용자 없음 등
            Map<String, Object> error = Map.of(
                "success", false,
                "message", e.getMessage()
            );
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(error);
        } catch (Exception e) {
            Map<String, Object> error = Map.of(
                "success", false,
                "message", "토큰 발급 중 오류가 발생했습니다."
            );
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(error);
        }
    }
}
