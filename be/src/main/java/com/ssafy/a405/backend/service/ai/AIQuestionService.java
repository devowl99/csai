package com.ssafy.a405.backend.service.ai;

import com.ssafy.a405.backend.domain.entity.*;
import com.ssafy.a405.backend.domain.enums.GroupRole;
import com.ssafy.a405.backend.dto.request.ai.AIQuestionGenerateRequest;
import com.ssafy.a405.backend.dto.request.ai.AITopicGenerateRequest;
import com.ssafy.a405.backend.repository.AIQuestionRepository;
import com.ssafy.a405.backend.repository.GroupJobMappingRepository;
import com.ssafy.a405.backend.repository.GroupMemberRepository;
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
public class AIQuestionService {

    private final AIQuestionRepository aiQuestionRepository;
    private final GroupMemberRepository groupMemberRepository;
    private final GroupJobMappingRepository groupJobMappingRepository;
    private final JobCompetencyRepository jobCompetencyRepository;
    private final AIServerClient aiServerClient;

    @Value("${app.public-base-url}")
    private String publicBaseUrl;

    private static final int QUESTION_BATCH_SIZE = 50;

    // 질문 생성 요청
    @Transactional
    public void generateQuestions(Long groupId) {
        log.info("[AI-QUESTION] 질문 생성 서비스 시작: groupId={}", groupId);
        // 멱등성 체크 - 그룹 생성 시 1회만 질문 생성
//        if (aiQuestionRepository.existsByGroupId(groupId)) return;

        // group-job mapping 가져오기 with fetch join
        List<GroupJobMapping> mappings =
                groupJobMappingRepository.findByGroupIdWithJob(groupId);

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
        List<AIQuestionGenerateRequest.JobPayload> payloadJobs =
                jobs.stream()
                        .map(job -> AIQuestionGenerateRequest.JobPayload.builder()
                                .jobId(job.getJobId())
                                .highLevel(job.getHighLevel())
                                .midLevel(job.getMidLevel())
                                .lowLevel(job.getLowLevel())
                                .jobName(job.getJobName())
                                .competencies(
                                        competencyMap.getOrDefault(job.getJobId(), List.of())
                                )
                                .build()
                        )
                        .toList();

        log.info("[AI-QUESTION] AI 서버에 질문 생성 요청 발송 준비");
        // AI 서버 요청 DTO 생성
        AIQuestionGenerateRequest request =
                AIQuestionGenerateRequest.builder()
                        .groupId(groupId)
                        .questionCount(QUESTION_BATCH_SIZE)
                        .jobs(payloadJobs)
                        .callbackUrl(publicBaseUrl + "/api/ai/callback/questions")
                        .requestId(UUID.randomUUID().toString())
                        .build();

        // 비동기 요청
        aiServerClient.requestQuestionGeneration(request)
                .doOnSuccess(v -> log.info("[AI-QUESTION] AI 서버 요청 성공: requestId"))
                .doOnError(e -> log.error("[AI-QUESTION] AI 서버 요청 실패: {}", e.getMessage()))
                .subscribe();
    }


    // 이용하지 않은 질문 조회
    @Transactional
    public Optional<AIQuestion> getRandomUnreadQuestion(Long groupId) {

        // 1. 미사용 질문 조회
        List<AIQuestion> questions =
                aiQuestionRepository.findByGroupIdAndIsReadFalse(groupId);

        // 2-1. 사용 가능한 질문이 없다면
        if (questions.isEmpty()) return Optional.empty();

        // 2-2. 사용 가능한 질문이 있다면 랜덤 선택
        AIQuestion selected = questions.get(
                ThreadLocalRandom.current().nextInt(questions.size())
        );

        // 3. 상태 변경
        selected.markAsRead();

        return Optional.of(selected);
    }

}
