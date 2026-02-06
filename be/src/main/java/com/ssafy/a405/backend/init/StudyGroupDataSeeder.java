package com.ssafy.a405.backend.init;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ssafy.a405.backend.domain.entity.StudyGroup;
import com.ssafy.a405.backend.domain.entity.User;
import com.ssafy.a405.backend.repository.StudyGroupRepository;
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
import java.util.List;
import java.util.Map;

@Slf4j
@Component
@Profile("dev")
@Order(3)
@RequiredArgsConstructor
public class StudyGroupDataSeeder implements ApplicationRunner {

    private final StudyGroupRepository studyGroupRepository;
    private final UserRepository userRepository;
    private final ObjectMapper objectMapper;

    @Override
    @Transactional
    public void run(ApplicationArguments args) throws Exception {

        ClassPathResource resource =
                new ClassPathResource("data/groups.json");

        if (!resource.exists()) {
            log.warn("StudyGroupDataSeeder skipped (classpath:data/groups.json not found)");
            return;
        }

        List<Map<String, Object>> groups;
        try (InputStream is = resource.getInputStream()) {
            groups = objectMapper.readValue(is, new TypeReference<>() {});
        }

        for (Map<String, Object> wrapper : groups) {
            Map<String, Object> g = (Map<String, Object>) wrapper.get("group");

            String title = (String) g.get("title");
            if (studyGroupRepository.findByTitle(title).isPresent()) {
                continue;
            }

            String leaderEmail = (String) g.get("leaderEmail");
            User leader = userRepository.findByEmail(leaderEmail)
                    .orElseThrow(() ->
                            new IllegalStateException("Leader not found: " + leaderEmail));

            StudyGroup group = StudyGroup.create(
                    leader,
                    title,
                    (String) g.get("description"),
                    (Integer) g.get("maxMembers")
            );

            studyGroupRepository.save(group);
        }

        log.info("StudyGroupDataSeeder completed ({} groups)", groups.size());
    }
}
