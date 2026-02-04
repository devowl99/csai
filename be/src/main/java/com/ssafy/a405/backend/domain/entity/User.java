package com.ssafy.a405.backend.domain.entity;

import com.ssafy.a405.backend.domain.enums.SocialType;
import jakarta.persistence.*;
import java.time.LocalDateTime;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
@Entity
@Table(name = "users")
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "user_id")
    private Long id;

    private String email;

    private String password;

    private String nickname;

    @Column(name = "profile_url")
    private String profileUrl;

    @Enumerated(EnumType.STRING)
    @Column(name = "social_type")
    private SocialType socialType;

    @Column(name = "provider_user_id")
    private String providerUserId;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @Column(name = "deleted_at")
    private LocalDateTime deletedAt;


    // 카카오 로그인 유저 생ㅅ어
    public static User createKakaoUser(Long kakaoId, String nickname) {
        User u = User.builder()
                .email(kakaoId+"") // String으로 변환
                .nickname(nickname)
                .socialType(SocialType.KAKAO)
                .password(null)
                .createdAt(LocalDateTime.now())
                .build();

        return u;
    }
}
