package com.ssafy.a405.backend.dto.request.auth;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@NoArgsConstructor
@Schema(description = "회원가입 요청")
public class AuthSignupRequest {
    @Schema(description = "이메일", example = "user@example.com")
    private String email;
    
    @Schema(description = "비밀번호", example = "password123")
    private String password;
    
    @Schema(description = "닉네임", example = "홍길동")
    private String nickname;
}
