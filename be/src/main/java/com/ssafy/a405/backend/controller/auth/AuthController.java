package com.ssafy.a405.backend.controller.auth;

import com.ssafy.a405.backend.domain.entity.User;
import com.ssafy.a405.backend.dto.request.auth.AuthLoginRequest;
import com.ssafy.a405.backend.dto.request.auth.AuthSignupRequest;
import com.ssafy.a405.backend.dto.response.auth.AuthLoginResponse;
import com.ssafy.a405.backend.dto.response.auth.AuthSignupResponse;
import com.ssafy.a405.backend.repository.UserRepository;
import com.ssafy.a405.backend.service.auth.AuthService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {
    
    private final AuthService authService;
    private final AuthenticationManager authenticationManager;
    private final UserRepository userRepository;
    
    @PostMapping("/signup")
    public ResponseEntity<?> signup(@RequestBody AuthSignupRequest request) {
        try {
            AuthSignupResponse response = authService.signup(request);
            return ResponseEntity.status(HttpStatus.CREATED).body(response);
        } catch (IllegalArgumentException e) {
            // 입력 검증 실패 + 비즈니스 로직 실패
            Map<String, Object> error = Map.of(
                "success", false,
                "message", e.getMessage()
            );
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(error);
        }
    }
    
    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody AuthLoginRequest request, HttpServletRequest httpRequest) {
        try {
            // Spring Security 인증 처리 (비밀번호 검증 포함)
            Authentication authentication = authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(
                    request.getEmail(),
                    request.getPassword()
                )
            );
            
            // SecurityContext를 HttpSession에 저장 (Redis에 세션 저장)
            SecurityContextHolder.getContext().setAuthentication(authentication);
            HttpSession session = httpRequest.getSession(true); // 세션 생성
            session.setAttribute("SPRING_SECURITY_CONTEXT", SecurityContextHolder.getContext());
            
            // 사용자 정보 반환 (비밀번호 검증은 이미 완료됨)
            AuthLoginResponse response = authService.login(request.getEmail());
            return ResponseEntity.ok(response);
        } catch (BadCredentialsException e) {
            // Spring Security 인증 실패 (사용자 없음 또는 비밀번호 불일치)
            Map<String, Object> error = Map.of(
                "success", false,
                "message", "이메일 또는 비밀번호가 일치하지 않습니다."
            );
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(error);
        } catch (IllegalArgumentException e) {
            // 입력 검증 실패
            Map<String, Object> error = Map.of(
                "success", false,
                "message", e.getMessage()
            );
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(error);
        }
    }
    
    @PostMapping("/logout")
    public ResponseEntity<?> logout(HttpServletRequest request) {
        SecurityContextHolder.clearContext();
        
        // Redis 세션도 삭제
        HttpSession session = request.getSession(false);
        if (session != null) {
            session.invalidate();
        }
        
        return ResponseEntity.ok().build();
    }
    
    @GetMapping("/me")
    public ResponseEntity<?> getCurrentUser() {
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
            
            // AuthLoginResponse의 UserInfo 재사용
            AuthLoginResponse.UserInfo userInfo = new AuthLoginResponse.UserInfo(
                user.getId(),
                user.getEmail(),
                user.getNickname()
            );
            
            return ResponseEntity.ok(userInfo);
        } catch (Exception e) {
            Map<String, Object> error = Map.of(
                "success", false,
                "message", "서버 내부 오류가 발생했습니다."
            );
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(error);
        }
    }
}
