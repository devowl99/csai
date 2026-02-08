package com.ssafy.a405.backend.init;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ssafy.a405.backend.domain.entity.Report;
import com.ssafy.a405.backend.domain.entity.Session;
import com.ssafy.a405.backend.domain.entity.StudyGroup;
import com.ssafy.a405.backend.domain.enums.ReportStatus;
import com.ssafy.a405.backend.repository.InterviewSessionRepository;
import com.ssafy.a405.backend.repository.ReportRepository;
import com.ssafy.a405.backend.repository.StudyGroupRepository;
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
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Slf4j
@Component
@Profile("dev")
@Order(5)
@RequiredArgsConstructor
public class ReportDataSeeder implements ApplicationRunner {

    private final ReportRepository reportRepository;
    private final InterviewSessionRepository sessionRepository;
    private final StudyGroupRepository studyGroupRepository;
    private final ObjectMapper objectMapper;

    @Override
    @Transactional
    public void run(ApplicationArguments args) throws Exception {
        ClassPathResource reportResource = new ClassPathResource("data/report.json");
        if (!reportResource.exists()) {
            log.warn("ReportDataSeeder skipped (classpath:data/report.json not found)");
            return;
        }

        // session.json 인덱싱: sessionKey -> session 정보 Map
        Map<Long, Map<String, Object>> sessionIndex = new HashMap<>();
        ClassPathResource sessionResource = new ClassPathResource("data/session.json");
        if (!sessionResource.exists()) {
            throw new IllegalStateException("session.json not found");
        }

        List<Map<String, Object>> sessions;
        try (InputStream is = sessionResource.getInputStream()) {
            sessions = objectMapper.readValue(is, new TypeReference<>() {});
        }
        for (Map<String, Object> s : sessions) {
            Long key = ((Number) s.get("sessionKey")).longValue();
            sessionIndex.put(key, s);
        }

        List<Map<String, Object>> reports;
        try (InputStream is = reportResource.getInputStream()) {
            reports = objectMapper.readValue(is, new TypeReference<>() {});
        }

        for (Map<String, Object> r : reports) {
            Long sessionKey = ((Number) r.get("sessionKey")).longValue();
            Map<String, Object> sessionInfo = sessionIndex.get(sessionKey);

            if (sessionInfo == null) {
                throw new IllegalStateException("Session key not found in session.json: " + sessionKey);
            }

            String groupTitle = (String) sessionInfo.get("groupTitle");
            String hostEmail = (String) sessionInfo.get("hostEmail");
            String title = (String) sessionInfo.get("title");
            LocalDateTime startTime = LocalDateTime.parse((String) sessionInfo.get("startTime"));

            Session session = sessionRepository
                    .findByGroup_TitleAndHost_EmailAndTitleAndStartTime(groupTitle, hostEmail, title, startTime)
                    .orElseThrow(() -> new IllegalStateException("Session not found by natural keys: " + sessionKey));

            if (reportRepository.existsBySession_Id(session.getId())) {
                continue;
            }

            StudyGroup group = studyGroupRepository.findByTitle(groupTitle)
                    .orElseThrow(() -> new IllegalStateException("Group not found: " + groupTitle));

            Report report = Report.builder()
                    .session(session)
                    .group(group)
                    .status(ReportStatus.valueOf((String) r.get("status")))
                    .createdAt(LocalDateTime.parse((String) r.get("createdAt")))
                    .build();

            reportRepository.save(report);
        }

        log.info("ReportDataSeeder completed ({} reports)", reports.size());
    }
}
