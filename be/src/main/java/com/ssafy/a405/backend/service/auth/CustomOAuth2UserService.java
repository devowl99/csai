package com.ssafy.a405.backend.service.auth;

import com.ssafy.a405.backend.domain.entity.User;
import com.ssafy.a405.backend.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.client.userinfo.DefaultOAuth2UserService;
import org.springframework.security.oauth2.client.userinfo.OAuth2UserRequest;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.user.DefaultOAuth2User;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class CustomOAuth2UserService extends DefaultOAuth2UserService {

    private final UserRepository userRepository;

    @Override
    public OAuth2User loadUser(OAuth2UserRequest userRequest) throws OAuth2AuthenticationException {
        OAuth2User oauth2User = super.loadUser(userRequest);

        // 유저 정보 받아오기
        Map<String, Object> attrs = oauth2User.getAttributes();

        // 카카오 아이디
        Long kakaoId = ((Number) attrs.get("id")).longValue();

        // 이메일
        // Map<String, Object> kakaoAccount = (Map<String, Object>) attrs.get("kakao_account");

        // 닉네임
        Map<String, Object> properties = (Map<String, Object>) attrs.get("properties");
        String nickname = properties != null ? (String) properties.get("nickname") : null;

        // 매핑
        User user = userRepository.findByEmailAndDeletedAtIsNull(kakaoId+"")
                .orElseGet(() -> {
                    User newUser = User.createKakaoUser(kakaoId, nickname);
                    return userRepository.save(newUser);
                });

        return new DefaultOAuth2User(
                List.of(new SimpleGrantedAuthority("ROLE_USER")),
                attrs,
                "id"
        );

    }
}
