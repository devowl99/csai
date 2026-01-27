package com.ssafy.a405.backend.service.auth;

import com.ssafy.a405.backend.domain.entity.User;
import com.ssafy.a405.backend.domain.enums.SocialType;
import com.ssafy.a405.backend.dto.request.auth.AuthSignupRequest;
import com.ssafy.a405.backend.dto.response.auth.AuthLoginResponse;
import com.ssafy.a405.backend.dto.response.auth.AuthSignupResponse;
import com.ssafy.a405.backend.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
@Transactional
public class AuthService {
    
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    
    public AuthSignupResponse signup(AuthSignupRequest request) {
        // 최소 검증 (null/blank 체크)
        if (request.getEmail() == null || request.getEmail().isBlank()) {
            throw new IllegalArgumentException("이메일은 필수입니다.");
        }
        if (request.getPassword() == null || request.getPassword().isBlank()) {
            throw new IllegalArgumentException("비밀번호는 필수입니다.");
        }
        if (request.getNickname() == null || request.getNickname().isBlank()) {
            throw new IllegalArgumentException("닉네임은 필수입니다.");
        }
        
        // 이메일 중복 확인 (회원 탈퇴한 이메일은 제외)
        if (userRepository.existsByEmailAndDeletedAtIsNull(request.getEmail())) {
            throw new IllegalArgumentException("이미 존재하는 이메일입니다.");
        }
        
        // User 엔티티 생성
        User user = User.builder()
            .email(request.getEmail())
            .password(passwordEncoder.encode(request.getPassword()))
            .nickname(request.getNickname())
            .socialType(SocialType.LOCAL)
            .createdAt(LocalDateTime.now())
            .updatedAt(LocalDateTime.now())
            .build();
        
        userRepository.save(user);
        return AuthSignupResponse.of();
    }
    
    public AuthLoginResponse login(String email) {
        // 최소 검증 (null/blank 체크)
        if (email == null || email.isBlank()) {
            throw new IllegalArgumentException("이메일은 필수입니다.");
        }
        
        // authenticationManager가 이미 비밀번호 검증을 완료했으므로,
        // 사용자 정보만 조회해서 반환
        User user = userRepository.findByEmailAndDeletedAtIsNull(email)
            .orElseThrow(() -> new IllegalArgumentException("사용자를 찾을 수 없습니다."));
        
        // Spring Security가 세션 생성 (Controller에서 처리)
        return AuthLoginResponse.of(user.getId(), user.getEmail(), user.getNickname());
    }
}
