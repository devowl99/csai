package com.ssafy.a405.backend.dto.response.auth;

import lombok.AllArgsConstructor;
import lombok.Getter;

@Getter
@AllArgsConstructor
public class AuthSignupResponse {
    private boolean success;
    private String message;
    
    public static AuthSignupResponse of() {
        return new AuthSignupResponse(
            true,
            "회원가입이 완료되었습니다."
        );
    }
}
