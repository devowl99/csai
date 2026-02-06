package com.ssafy.a405.backend.dto.request.report;

public record ReportChunkCallbackRequest(
        Long groupId,
        Long sessionId,
        Integer order,
        String question_topic,
        String answer,
        String summary,
        String feedback,
        String sentiment,
        String intention,
        String pause,
        String silence
) {
}
