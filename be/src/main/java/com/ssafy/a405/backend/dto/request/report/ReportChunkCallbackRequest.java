package com.ssafy.a405.backend.dto.request.report;

import java.util.List;

public record ReportChunkCallbackRequest(
        Long groupId,
        Long sessionId,
        Integer order,
        String question_topic,
        String answer,
        String summary,
        String feedback,
        List<Double> sentiment,
        String intention,
        String pause,
        String silence
) {
}
