package com.ssafy.a405.backend.dto.response.auth;

import lombok.AllArgsConstructor;
import lombok.Getter;

@Getter
@AllArgsConstructor
public class AuthLoginResponse {
    private boolean success;
    private String message;
    private UserInfo user;
    
    @Getter
    @AllArgsConstructor
    public static class UserInfo {
        private Long userId;
        private String email;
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
