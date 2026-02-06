package com.ssafy.a405.backend.config;

import com.ssafy.a405.backend.security.OAuth2SuccessHandler;
import com.ssafy.a405.backend.service.auth.CustomOAuth2UserService;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.session.data.redis.config.annotation.web.http.EnableRedisHttpSession;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;
import java.util.List;

@Configuration
@EnableWebSecurity
@EnableRedisHttpSession(maxInactiveIntervalInSeconds = 3600) // 1시간
@RequiredArgsConstructor
public class SecurityConfig {

    private final CustomOAuth2UserService customOAuth2UserService;
    private final OAuth2SuccessHandler oAuth2SuccessHandler;

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public AuthenticationManager authenticationManager(AuthenticationConfiguration config) throws Exception {
        return config.getAuthenticationManager();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration configuration = new CorsConfiguration();
        configuration.setAllowedOrigins(List.of(
                "http://localhost:8080",
                "http://127.0.0.1:8080",
                "http://127.0.0.1:8000",
                "https://localhost:8080",
                "https://127.0.0.1:8000",
                "http://localhost:3000",
                "http://localhost:5173", "https://localhost:5173", // 로컬용
                "http://i14a405.p.ssafy.io",
                "https://i14a405.p.ssafy.io",
                "https://video-conference-test.duckdns.org",
                "http://video-conference-test.duckdns.org"));
        configuration.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        configuration.setAllowedHeaders(List.of("*"));
        configuration.setAllowCredentials(true); // 쿠키 포함 허용
        configuration.setMaxAge(3600L);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", configuration);
        return source;
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
                .cors(cors -> cors.configurationSource(corsConfigurationSource())) // CORS 설정
                .csrf(csrf -> csrf.disable()) // API 서버이므로 CSRF 비활성화
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.IF_REQUIRED))
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers("/api/auth/signup", "/api/auth/login").permitAll() // 회원가입, 로그인은 허용
                        .requestMatchers("/api/groups/preview").permitAll() // 그룹 미리보기는 비로그인 허용
                        .requestMatchers("/api/groups").permitAll() // 그룹 목록 조회는 비로그인 허용 (GET only, 생성은 인증 필요)
                        .requestMatchers("/api/jobs").permitAll() // 직무 카테고리 조회는 비로그인 허용
                        .requestMatchers("/api/ai/callback/**").permitAll() // ai 콜백 함수
                        .requestMatchers("/swagger-ui/**", "/swagger-ui.html", "/v3/api-docs/**").permitAll() // Swagger UI 허용
                        .requestMatchers("/oauth2/**", "/login/oauth2/**").permitAll() // kakao Oauth
                        .requestMatchers("/*.html", "/*.css", "/*.js", "/*.png", "/*.jpg", "/*.gif", "/*.ico").permitAll() // Static 리소스 허용
                        .requestMatchers("/ws/chat/**").authenticated() // WebSocket 연결은 인증 필요
                        .requestMatchers("/api/video/**").authenticated() // 화상회의 API 인증 필요
                        .requestMatchers("/internal/reports/callback/chunks").permitAll()
                        .anyRequest().authenticated() // 나머지는 인증 필요
                );
//                // OAuth2 로그인 활성화
//                .oauth2Login(oauth -> oauth
//                        .userInfoEndpoint(userInfo -> userInfo.userService(customOAuth2UserService))
//                        .successHandler(oAuth2SuccessHandler));

        return http.build();
    }
}
