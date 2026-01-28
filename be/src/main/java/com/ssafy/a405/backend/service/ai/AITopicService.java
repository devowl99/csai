package com.ssafy.a405.backend.service.ai;

import com.ssafy.a405.backend.dto.request.ai.AITopicGenerateRequest;
import com.ssafy.a405.backend.repository.AITopicRepository;
import com.ssafy.a405.backend.repository.GroupJobMappingRepository;
import com.ssafy.a405.backend.repository.JobCompetencyRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class AITopicService {

    private final AITopicRepository aiTopicRepository;
    private final GroupJobMappingRepository groupJobMappingRepository;
    private final JobCompetencyRepository jobCompetencyRepository;
    private final AIServerClient aiServerClient;

    @Value("${app.public-base-url}")
    private String publicBaseUrl;

    public void generateTopics(Long groupId) {

        // 멱등성 체크
        if (aiTopicRepository.existsByGroupId(groupId)) {
            return;
        }

        // 그룹이 선택한 Job 엔티티 목록 조회
        List<AITopicGenerateRequest.JobPayload> jobs =
                groupJobMappingRepository.findByGroupId(groupId)
                        .stream()
                        .map(mapping -> mapping.getJob())
                        .map(job -> AITopicGenerateRequest.JobPayload.builder()
                                .jobId(job.getJobId())
                                .jobName(job.getJobName())
                                .competencies(
                                        jobCompetencyRepository.findByJob_JobId(job.getJobId())
                                                .stream()
                                                .map(c -> c.getContent())
                                                .toList()
                                )
                                .build()
                        )
                        .collect(Collectors.toList());

        // AI 서버 요청 DTO 생성 (Builder 사용)
        AITopicGenerateRequest request = AITopicGenerateRequest.builder()
                .groupId(groupId)
                .topicCount(50)
                .jobs(jobs)
                .callbackUrl(publicBaseUrl + "/api/ai/callback/topics")
                .requestId(UUID.randomUUID().toString())
                .build();

        // 비동기 요청
        aiServerClient.requestTopicGeneration(request).subscribe();
    }
}
