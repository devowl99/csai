package com.ssafy.a405.backend.init;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ssafy.a405.backend.domain.entity.Report;
import com.ssafy.a405.backend.domain.entity.ReportChunk;
import com.ssafy.a405.backend.domain.entity.Session;
import com.ssafy.a405.backend.domain.entity.StudyGroup;
import com.ssafy.a405.backend.repository.InterviewSessionRepository;
import com.ssafy.a405.backend.repository.ReportChunkRepository;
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
@Order(6)
@RequiredArgsConstructor
public class ReportChunkDataSeeder implements ApplicationRunner {

    private final ReportChunkRepository reportChunkRepository;
    private final ReportRepository reportRepository;
    private final InterviewSessionRepository sessionRepository;
    private final StudyGroupRepository studyGroupRepository;
    private final ObjectMapper objectMapper;

    @Override
    @Transactional
    public void run(ApplicationArguments args) throws Exception {
        ClassPathResource chunkResource = new ClassPathResource("data/report_chunk.json");
        if (!chunkResource.exists()) {
            log.warn("ReportChunkDataSeeder skipped (classpath:data/report_chunk.json not found)");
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

        List<Map<String, Object>> chunks;
        try (InputStream is = chunkResource.getInputStream()) {
            chunks = objectMapper.readValue(is, new TypeReference<>() {});
        }

        for (Map<String, Object> c : chunks) {
            Long sessionKey = ((Number) c.get("sessionKey")).longValue();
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

            Report report = reportRepository.findBySession_Id(session.getId())
                    .orElseThrow(() -> new IllegalStateException("Report not found for session: " + session.getId()));

            Integer order = ((Number) c.get("order")).intValue();
            if (reportChunkRepository.existsByReport_IdAndOrder(report.getId(), order)) {
                continue;
            }

            StudyGroup group = studyGroupRepository.findByTitle(groupTitle)
                    .orElseThrow(() -> new IllegalStateException("Group not found: " + groupTitle));

            ReportChunk chunk = ReportChunk.builder()
                    .report(report)
                    .session(session)
                    .group(group)
                    .order(order)
                    .questionTopic((String) c.get("questionTopic"))
                    .answer((String) c.get("answer"))
                    .summary((String) c.get("summary"))
                    .feedback((String) c.get("feedback"))
                    .sentiment(objectMapper.writeValueAsString(c.get("sentiment")))
                    .intention((String) c.get("intention"))
                    .pause((String) c.get("pause"))
                    .silence((String) c.get("silence"))
                    .build();

            reportChunkRepository.save(chunk);
        }

        log.info("ReportChunkDataSeeder completed ({} chunks)", chunks.size());
    }
}
