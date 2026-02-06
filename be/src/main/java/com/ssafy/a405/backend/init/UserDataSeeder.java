package com.ssafy.a405.backend.init;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ssafy.a405.backend.domain.entity.User;
import com.ssafy.a405.backend.domain.enums.SocialType;
import com.ssafy.a405.backend.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.io.InputStream;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

@Slf4j
@Component
@Profile("dev")
@Order(2)
@RequiredArgsConstructor
public class UserDataSeeder implements ApplicationRunner {

    private final UserRepository userRepository;
    private final ObjectMapper objectMapper;

    @Override
    @Transactional
    public void run(ApplicationArguments args) throws Exception {

        ClassPathResource resource =
                new ClassPathResource("data/users.json");

        if (!resource.exists()) {
            log.warn("UserDataSeeder skipped (classpath:data/users.json not found)");
            return;
        }

        List<Map<String, String>> users;
        try (InputStream is = resource.getInputStream()) {
            users = objectMapper.readValue(is, new TypeReference<>() {});
        }

        for (Map<String, String> u : users) {
            String email = u.get("email");

            if (userRepository.existsByEmail(email)) continue;

            User user = User.builder()
                    .email(email)
                    .password(u.get("password"))
                    .nickname(u.get("nickname"))
                    .socialType(SocialType.valueOf(u.get("socialType")))
                    .createdAt(LocalDateTime.now())
                    .build();

            userRepository.save(user);
        }

        log.info("UserDataSeeder completed ({} users)", users.size());
    }
}
