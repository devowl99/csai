package com.ssafy.a405.backend.service.ai;

import com.ssafy.a405.backend.repository.AIQuestionRepository;
import com.ssafy.a405.backend.repository.GroupJobMappingRepository;
import com.ssafy.a405.backend.repository.JobCompetencyRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class AIQuestionService {

    private final AIQuestionRepository aiQuestionRepository;
    private final GroupJobMappingRepository groupJobMappingRepository;
    private final JobCompetencyRepository jobCompetencyRepository;
    private final AIServerClient aiServerClient;

    @Value("${app.public-base-url}")
    private String publicBaseUrl;

    public void generateQuestions(Long groupId) {

        // 멱등성 체크
        if (aiQuestionRepository.existsByGroupId(groupId)) return;
    }
}
