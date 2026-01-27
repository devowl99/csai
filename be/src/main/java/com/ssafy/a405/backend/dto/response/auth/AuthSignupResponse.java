package com.ssafy.a405.backend.dto.response.auth;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.AllArgsConstructor;
import lombok.Getter;

@Getter
@AllArgsConstructor
@Schema(description = "회원가입 응답")
public class AuthSignupResponse {
    @Schema(description = "성공 여부", example = "true")
    private boolean success;
    
    @Schema(description = "응답 메시지", example = "회원가입이 완료되었습니다.")
    private String message;
    
    public static AuthSignupResponse of() {
        return new AuthSignupResponse(
            true,
            "회원가입이 완료되었습니다."
        );
    }
}
