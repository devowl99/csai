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
            String jobName,
            List<String> competencies
    ) {}
}
