package com.ssafy.a405.backend.init;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ssafy.a405.backend.domain.entity.Session;
import com.ssafy.a405.backend.domain.entity.StudyGroup;
import com.ssafy.a405.backend.domain.entity.User;
import com.ssafy.a405.backend.domain.enums.SessionStatus;
import com.ssafy.a405.backend.repository.InterviewSessionRepository;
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
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

@Slf4j
@Component
@Profile("dev")
@Order(4)
@RequiredArgsConstructor
public class SessionDataSeeder implements ApplicationRunner {

    private final InterviewSessionRepository sessionRepository;
    private final StudyGroupRepository studyGroupRepository;
    private final UserRepository userRepository;
    private final ObjectMapper objectMapper;

    @Override
    @Transactional
    public void run(ApplicationArguments args) throws Exception {
        ClassPathResource resource = new ClassPathResource("data/session.json");
        if (!resource.exists()) {
            log.warn("SessionDataSeeder skipped (classpath:data/session.json not found)");
            return;
        }

        List<Map<String, Object>> sessions;
        try (InputStream is = resource.getInputStream()) {
            sessions = objectMapper.readValue(is, new TypeReference<>() {});
        }

        for (Map<String, Object> s : sessions) {
            String groupTitle = (String) s.get("groupTitle");
            String hostEmail = (String) s.get("hostEmail");
            String title = (String) s.get("title");
            LocalDateTime startTime = LocalDateTime.parse((String) s.get("startTime"));
            LocalDateTime endTime = LocalDateTime.parse((String) s.get("endTime"));
            SessionStatus status = SessionStatus.valueOf((String) s.get("sessionStatus"));

            StudyGroup group = studyGroupRepository.findByTitle(groupTitle)
                    .orElseThrow(() -> new IllegalStateException("Group not found: " + groupTitle));
            User host = userRepository.findByEmail(hostEmail)
                    .orElseThrow(() -> new IllegalStateException("Host not found: " + hostEmail));

            if (sessionRepository.existsByGroup_IdAndHost_IdAndTitleAndStartTime(
                    group.getId(), host.getId(), title, startTime)) {
                continue;
            }

            Session session = new Session();
            session.setGroup(group);
            session.setHost(host);
            session.setTitle(title);
            session.setSessionStatus(status);
            session.setStartTime(startTime);
            session.setEndTime(endTime);

            sessionRepository.save(session);
        }

        log.info("SessionDataSeeder completed ({} sessions)", sessions.size());
    }
}
