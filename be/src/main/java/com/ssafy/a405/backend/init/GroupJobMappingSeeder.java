package com.ssafy.a405.backend.init;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ssafy.a405.backend.domain.entity.GroupJobMapping;
import com.ssafy.a405.backend.domain.entity.Job;
import com.ssafy.a405.backend.domain.entity.StudyGroup;
import com.ssafy.a405.backend.repository.GroupJobMappingRepository;
import com.ssafy.a405.backend.repository.JobRepository;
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

import java.io.IOException;

@Component
@Profile("dev")
@Order(5)
@RequiredArgsConstructor
@Slf4j
public class GroupJobMappingSeeder implements ApplicationRunner {

    private final ObjectMapper objectMapper;
    private final StudyGroupRepository studyGroupRepository;
    private final JobRepository jobRepository;
    private final GroupJobMappingRepository groupJobMappingRepository;

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        log.info("GroupJobMappingSeeder starting...");

        try {
            var resource = new ClassPathResource("data/group_job_mapping.json");
            JsonNode root = objectMapper.readTree(resource.getInputStream());
            if (!root.isArray()) {
                log.warn("group_job_mapping.json root is not array");
                return;
            }

            for (JsonNode item : root) {
                JsonNode groupNode = item.get("group");
                JsonNode jobsNode = item.get("jobs");

                if (groupNode == null || jobsNode == null || !jobsNode.isArray()) {
                    continue;
                }

                String title = groupNode.get("title").asText();
                String leaderEmail = groupNode.get("leaderEmail").asText();

                StudyGroup group = studyGroupRepository.findByTitle(title)
                        .orElse(null);

                if (group == null) {
                    log.warn("group not found: {}", title);
                    continue;
                }

                // 제목이 같아도 리더가 다르면 skip
                if (group.getLeader() == null || !leaderEmail.equals(group.getLeader().getEmail())) {
                    log.warn("leader mismatch for group: {} (expected: {})", title, leaderEmail);
                    continue;
                }

                for (JsonNode jobNode : jobsNode) {
                    String high = jobNode.get("highLevel").asText();
                    String mid = jobNode.get("midLevel").asText();
                    String low = jobNode.get("lowLevel").asText();
                    String jobName = jobNode.get("jobName").asText();

                    Job job = jobRepository
                            .findByHighLevelAndMidLevelAndLowLevelAndJobName(high, mid, low, jobName)
                            .orElse(null);

                    if (job == null) {
                        log.warn("job not found: {}/{}/{}/{}", high, mid, low, jobName);
                        continue;
                    }

                    boolean exists = groupJobMappingRepository
                            .existsByGroup_IdAndJob_JobId(group.getId(), job.getJobId());

                    if (!exists) {
                        groupJobMappingRepository.save(GroupJobMapping.create(group, job));
                    }
                }
            }

            log.info("GroupJobMappingSeeder completed.");
        } catch (IOException e) {
            log.error("Failed to read group_job_mapping.json", e);
        }
    }
}
