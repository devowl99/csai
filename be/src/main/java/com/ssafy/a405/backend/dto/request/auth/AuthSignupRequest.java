package com.ssafy.a405.backend.dto.request.auth;

import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@NoArgsConstructor
public class AuthSignupRequest {
    private String email;
    private String password;
    private String nickname;
}
