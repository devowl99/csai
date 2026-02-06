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
import org.springframework.security.core.parameters.P;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.List;
import java.util.Optional;

@Component
@Profile("dev")
@Order(1)
@RequiredArgsConstructor
@Slf4j
public class JobDataSeeder implements ApplicationRunner {

        private final JobRepository jobRepository;
        private final JobCompetencyRepository jobCompetencyRepository;

        @Override
        @Transactional
        public void run(ApplicationArguments args) throws Exception {
                log.info("JobDataSeeder starting ...");

                // 경로 탐색
                Path path = Paths.get("ai", "data", "openapi", "jobdo_NCS_filtering.json");
                if (!Files.exists(path)) {
                        log.warn("JobDataSeeder skipped: file not found at {}", path.toAbsolutePath());
                        return;
                }

                // seeder 주입
                try (JsonParser parser = new JsonFactory().createParser(path.toFile())) {
                        // root: {"high" : {"mid" : {"low" : {"jobName" : {"competency" : {"desc" : "..."}}}}}}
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
                                                                jobRepository.findByHighLevelAndMidLevelAndLowLevelAndJobName(high, mid, low, jobName);

                                                        Job job;
                                                        if (existing.isPresent()) job = existing.get();
                                                        else {
                                                                job = jobRepository.save(Job.builder()
                                                                        .highLevel(high)
                                                                        .midLevel(mid)
                                                                        .lowLevel(low)
                                                                        .jobName(jobName)
                                                                        .build());
                                                        }

                                                        while (parser.nextToken() != JsonToken.END_OBJECT) {
                                                                String competencyName = parser.currentName();
                                                                parser.nextToken(); // START_OBJECT for { desc : ... } or other
                                                                parser.skipChildren(); // desc는 저장 안 함

                                                                if (!jobCompetencyRepository.existsByJobAndContent(job, competencyName)) {
                                                                        jobCompetencyRepository.save(JobCompetency.builder()
                                                                                .job(job)
                                                                                .content(competencyName)
                                                                                .build());
                                                                }
                                                        }
                                                }
                                        }
                                }
                        }

                        log.info("JobDataSeeder completed.");
                } catch (IOException e) {
                        log.error("JobDataSeeder failed to read JSON file", e);
                }

        }

//        @Override
//        @Transactional
//        public void run(ApplicationArguments args) {
//                log.info("JobDataSeeder starting...");
//
//                /*
//                 * [WARNING] 아래 데이터는 초기 개발 및 테스트를 위한 하드코딩된 더미 데이터입니다.
//                 * 추후 CSV 파일 로더 또는 정식 데이터 인덱싱 로직이 완성되면 이 부분은 삭제될 예정입니다.
//                 * 데이터 범위: 정보통신 -> 정보기술 -> (전략, 컨설팅, 아키텍처, 임베디드)
//                 */
//                String high = "정보통신";
//
//                // 1. 정보기술전략·계획
//                String midIT = "정보기술";
//                String lowStrategy = "정보기술전략·계획";
//
//                createJobWithCompetencies(high, midIT, lowStrategy, "정보기술전략", List.of(
//                                "정보기술 전략 기획", "정보기술 거버넌스 전략 수립", "정보기술 R&D 전략 수립",
//                                "정보기술 프로세스관리 전략 수립", "정보기술 아키텍처 계획 수립",
//                                "정보기술 협업관리 전략 수립", "정보기술 투자계획 수립"));
//
//                createJobWithCompetencies(high, midIT, lowStrategy, "정보기술컨설팅", List.of(
//                                "정보기술 컨설팅 기획", "정보기술 조직 경영전략 분석", "정보기술 조직 경영환경 분석",
//                                "정보기술 컨설팅 대상업무 분석", "정보기술 컨설팅 목표 수립",
//                                "정보기술 컨설팅 대상업무 개선방안 도출", "정보시스템 개선방안 도출"));
//
//                // 2. 정보기술개발
//                String lowDev = "정보기술개발";
//                createJobWithCompetencies(high, midIT, lowDev, "SW아키텍처", List.of(
//                                "SW아키텍처 수행 관리", "SW아키텍처 비전 수립", "SW아키텍처 요소기술선정",
//                                "SW아키텍처 이행", "SW아키텍처 테스트", "SW 개발 지원", "SW아키텍처 변경 관리"));
//
//                createJobWithCompetencies(high, midIT, lowDev, "임베디드SW엔지니어링", List.of(
//                                "하드웨어 분석", "임베디드 시스템 테스팅", "기술문서 개발",
//                                "펌웨어 분석", "펌웨어 설계", "펌웨어 구현 환경 구축", "펌웨어 구현"));
//
//                log.info("JobDataSeeder completed.");
//        }
//
//        private void createJobWithCompetencies(String high, String mid, String low, String name,
//                        List<String> contents) {
//                Job job = jobRepository.findByHighLevelAndMidLevelAndLowLevelAndJobName(high, mid, low, name)
//                                .orElseGet(() -> jobRepository.save(Job.builder()
//                                                .highLevel(high)
//                                                .midLevel(mid)
//                                                .lowLevel(low)
//                                                .jobName(name)
//                                                .build()));
//
//                for (String content : contents) {
//                        if (!jobCompetencyRepository.existsByJobAndContent(job, content)) {
//                                jobCompetencyRepository.save(JobCompetency.builder()
//                                                .job(job)
//                                                .content(content)
//                                                .build());
//                        }
//                }
//        }
}
