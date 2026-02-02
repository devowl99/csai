package com.ssafy.a405.backend.init;

import com.ssafy.a405.backend.domain.entity.User;
import com.ssafy.a405.backend.domain.enums.SocialType;
import com.ssafy.a405.backend.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

@Component
@RequiredArgsConstructor
@Slf4j
public class SystemUserSeeder implements ApplicationRunner {

    private final UserRepository userRepository;

    @Override
    @Transactional
    public void run(ApplicationArguments args) throws Exception {
        String systemEmail = "system@a405.com";

        if (!userRepository.existsByEmail(systemEmail)) {
            User systemUser = User.builder()
                    .email(systemEmail)
                    .nickname("SYSTEM")
                    .password("SYSTEM_PASSWORD_DO_NOT_USE!@#") // Dummy password
                    .socialType(SocialType.LOCAL)
                    .createdAt(LocalDateTime.now())
                    .updatedAt(LocalDateTime.now())
                    .build();

            userRepository.save(systemUser);
            log.info("System user created: {}", systemEmail);
        } else {
            log.info("System user already exists.");
        }
    }
}
