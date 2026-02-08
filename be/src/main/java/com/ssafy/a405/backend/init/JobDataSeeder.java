package com.ssafy.a405.backend.init;

import com.fasterxml.jackson.core.JsonFactory;
import com.fasterxml.jackson.core.JsonParser;
import com.fasterxml.jackson.core.JsonToken;
import com.ssafy.a405.backend.domain.entity.Job;
import com.ssafy.a405.backend.domain.entity.JobCompetency;
import com.ssafy.a405.backend.repository.JobCompetencyRepository;
import com.ssafy.a405.backend.repository.JobRepository;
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
import java.util.Optional;

@Slf4j
@Component
@Profile("dev")
@Order(1)
@RequiredArgsConstructor
public class JobDataSeeder implements ApplicationRunner {

        private final JobRepository jobRepository;
        private final JobCompetencyRepository jobCompetencyRepository;

        @Override
        @Transactional
        public void run(ApplicationArguments args) throws Exception {

                ClassPathResource resource =
                        new ClassPathResource("data/jobdo_NCS_filtering.json");

                if (!resource.exists()) {
                        log.warn("JobDataSeeder skipped: classpath:data/jobdo_NCS_filtering.json not found");
                        return;
                }

                try (
                        InputStream is = resource.getInputStream();
                        JsonParser parser = new JsonFactory().createParser(is)
                ) {

                        if (parser.nextToken() != JsonToken.START_OBJECT) {
                                log.warn("Invalid JSON root");
                                return;
                        }

                        String high = null, mid = null, low = null, jobName = null;

                        while (parser.nextToken() != JsonToken.END_OBJECT) {
                                high = parser.currentName();
                                parser.nextToken(); // START_OBJECT for mid

                                if (parser.currentToken() != JsonToken.START_OBJECT) {
                                        parser.skipChildren();
                                        continue;
                                }

                                while (parser.nextToken() != JsonToken.END_OBJECT) {
                                        mid = parser.currentName();
                                        parser.nextToken(); // START_OBJECT for low

                                        if (parser.currentToken() != JsonToken.START_OBJECT) {
                                                parser.skipChildren();
                                                continue;
                                        }

                                        while (parser.nextToken() != JsonToken.END_OBJECT) {
                                                low = parser.currentName();
                                                parser.nextToken(); // START_OBJECT for jobName

                                                if (parser.currentToken() != JsonToken.START_OBJECT) {
                                                        parser.skipChildren();
                                                        continue;
                                                }

                                                while (parser.nextToken() != JsonToken.END_OBJECT) {
                                                        jobName = parser.currentName();
                                                        parser.nextToken(); // START_OBJECT for competencies

                                                        if (parser.currentToken() != JsonToken.START_OBJECT) {
                                                                parser.skipChildren();
                                                                continue;
                                                        }

                                                        Optional<Job> existing =
                                                                jobRepository.findByHighLevelAndMidLevelAndLowLevelAndJobName(
                                                                        high, mid, low, jobName
                                                                );

                                                        Job job;
                                                        if (existing.isPresent()) {
                                                                job = existing.get();
                                                        } else {
                                                                job = jobRepository.save(
                                                                        Job.builder()
                                                                                .highLevel(high)
                                                                                .midLevel(mid)
                                                                                .lowLevel(low)
                                                                                .jobName(jobName)
                                                                                .build()
                                                                );
                                                        }

                                                        while (parser.nextToken() != JsonToken.END_OBJECT) {
                                                                String competencyName = parser.currentName();
                                                                parser.nextToken();
                                                                parser.skipChildren();

                                                                if (!jobCompetencyRepository.existsByJobAndContent(job, competencyName)) {
                                                                        jobCompetencyRepository.save(
                                                                                JobCompetency.builder()
                                                                                        .job(job)
                                                                                        .content(competencyName)
                                                                                        .build()
                                                                        );
                                                                }
                                                        }
                                                }
                                        }
                                }
                        }

                        log.info("JobDataSeeder completed.");
                }
        }
}