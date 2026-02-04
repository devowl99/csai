package com.ssafy.a405.backend.service.ai;

import com.ssafy.a405.backend.domain.entity.*;
import com.ssafy.a405.backend.dto.request.ai.AITopicGenerateRequest;
import com.ssafy.a405.backend.repository.AITopicRepository;
import com.ssafy.a405.backend.repository.GroupJobMappingRepository;
import com.ssafy.a405.backend.repository.JobCompetencyRepository;
import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class AITopicService {

    private final AITopicRepository aiTopicRepository;
    private final GroupJobMappingRepository groupJobMappingRepository;
    private final JobCompetencyRepository jobCompetencyRepository;
    private final AIServerClient aiServerClient;

    @Value("${app.public-base-url}")
    private String publicBaseUrl;

    private static final int TOPIC_BATCH_SIZE = 50;

    @Transactional
    public void generateTopics(Long groupId) {
        System.out.println("주제 생성 서비스 시작: groupId=");
        log.info("주제 생성 서비스 시작: groupId={}", groupId); // 로그 추가
        // 멱등성 체크 - 그룹 생성 시 1회만 토픽 생성
        if (aiTopicRepository.existsByGroupId(groupId)) return;
        log.info("이미 생성된 주제 없음. 진행합니다: groupId={}", groupId);     // 로그 추가
        // group-job mapping 가져오기 with fetch join
        List<GroupJobMapping> mappings =
                groupJobMappingRepository.findByGroupIdWithJob(groupId);
        log.info("매핑된 직무 발견: count={}, jobIds");     // 로그 추가
        // group-job mapping 내역이 없다면 return
        if (mappings.isEmpty()) return;

        // jobs : 그룹에 매핑된 직업들의 리스트
        List<Job> jobs = mappings.stream()
                .map(GroupJobMapping::getJob)
                .toList();

        // jobIds : 그룹에 매핑된 직업들의 아이디
        List<Long> jobIds = jobs.stream()
                .map(Job::getJobId)
                .toList();

        // competencyMap : 모든 competency 조회
        Map<Long, List<String>> competencyMap =
                jobCompetencyRepository.findByJob_JobIdIn(jobIds)
                        .stream()
                        .collect(Collectors.groupingBy(
                                jc -> jc.getJob().getJobId(),
                                        Collectors.mapping(JobCompetency::getContent, Collectors.toList())
                                ));

        // DTO payload 구성
        List<AITopicGenerateRequest.JobPayload> payloadJobs =
                jobs.stream()
                        .map(job -> AITopicGenerateRequest.JobPayload.builder()
                                .jobId(job.getJobId())
                                .jobName(job.getHighLevel())
                                .highLevel(job.getHighLevel())
                                .midLevel(job.getMidLevel())
                                .lowLevel(job.getLowLevel())
                                .competencies(
                                        competencyMap.getOrDefault(job.getJobId(), List.of())
                                )
                                .build()
                        )
                        .toList();
        log.info("AI 서버에 주제 생성 요청을 보냅니다: requestId");     // 로그 추가
        // AI 서버 요청 DTO 생성
        AITopicGenerateRequest request =
                AITopicGenerateRequest.builder()
                .groupId(groupId)
                .topicCount(TOPIC_BATCH_SIZE)
                .jobs(payloadJobs)
                .callbackUrl(publicBaseUrl + "/api/ai/callback/topics")
                .requestId(UUID.randomUUID().toString())
                .build();

        // 비동기 요청
        aiServerClient.requestTopicGeneration(request).subscribe();
    }


    // 이용하지 않은 주제 조회
    @Transactional
    public Optional<AITopic> getRandomUnreadTopic(Long groupId) {

        // 1. 미사용 주제 조회
        List<AITopic> topics =
                aiTopicRepository.findByGroupIdAndIsReadFalse(groupId);

        // 2-1. 사용 가능한 주제가 없다면
        if (topics.isEmpty()) return Optional.empty();

        // 2-2. 사용 가능한 주제가 있다면 랜덤 선택
        AITopic selected = topics.get(
                ThreadLocalRandom.current().nextInt(topics.size())
        );

        // 3. 상태 변경
        selected.markAsRead();

        return Optional.of(selected);
    }
}
