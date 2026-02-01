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

    @Transactional
    public void updateNickname(Long userId, String nickname) {

        User user = userRepository.findByIdAndDeletedAtIsNull(userId)
                .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 사용자입니다"));

        user.setNickname(nickname);
        user.setUpdatedAt(LocalDateTime.now());
    }
}
