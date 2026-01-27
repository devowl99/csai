package com.ssafy.a405.backend.dto.response.auth;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.AllArgsConstructor;
import lombok.Getter;

@Getter
@AllArgsConstructor
@Schema(description = "로그인 응답")
public class AuthLoginResponse {
    @Schema(description = "성공 여부", example = "true")
    private boolean success;
    
    @Schema(description = "응답 메시지", example = "로그인에 성공했습니다.")
    private String message;
    
    @Schema(description = "사용자 정보")
    private UserInfo user;
    
    @Getter
    @AllArgsConstructor
    @Schema(description = "사용자 정보")
    public static class UserInfo {
        @Schema(description = "사용자 ID", example = "1")
        private Long userId;
        
        @Schema(description = "이메일", example = "user@example.com")
        private String email;
        
        @Schema(description = "닉네임", example = "홍길동")
        private String nickname;
    }
    
    public static AuthLoginResponse of(Long userId, String email, String nickname) {
        return new AuthLoginResponse(
            true,
            "로그인에 성공했습니다.",
            new UserInfo(userId, email, nickname)
        );
    }
}
