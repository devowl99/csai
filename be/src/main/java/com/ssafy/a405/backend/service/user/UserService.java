package com.ssafy.a405.backend.service.user;

import com.ssafy.a405.backend.domain.entity.User;
import com.ssafy.a405.backend.repository.UserRepository;
import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
public class UserService {

    private final UserRepository userRepository;

    // 회원 정보 업데이트 (닉네임 변경)
    @Transactional
    public void updateNickname(Long userId, String nickname) {

        User user = userRepository.findByIdAndDeletedAtIsNull(userId)
                .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 사용자입니다"));

        user.setNickname(nickname);
        user.setUpdatedAt(LocalDateTime.now());
    }

    // 회원 탈퇴
    @Transactional
    public void withdraw(Long userId) {

        User user = userRepository.findByIdAndDeletedAtIsNull(userId)
                .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 사용자입니다."));

        if (user.getDeletedAt() != null) {
            throw new IllegalStateException("이미 탈퇴한 사용자입니다."); // 발생할 일 X
        }

        LocalDateTime now = LocalDateTime.now();

        user.setDeletedAt(now);
        user.setUpdatedAt(now);
    }
}
