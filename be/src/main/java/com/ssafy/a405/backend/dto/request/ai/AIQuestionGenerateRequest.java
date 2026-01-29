package com.ssafy.a405.backend.dto.request.ai;

import lombok.Builder;

import java.util.List;

@Builder
public record AIQuestionGenerateRequest(
        Long groupId,
        int questionCount,
        List<JobPayload> jobs,
        String callbackUrl,
        String requestId
) {

    @Builder
    public record JobPayload(
            Long jobId,
            String highLevel, // 대분류
            String midLevel, // 중분류
            String lowLevel, // 소분류
            String jobName, // 직무명
            List<String> competencies // 직무 역량 목록
    ) {}
}
