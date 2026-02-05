package com.ssafy.a405.backend.dto.response.report;

import java.util.List;

public record ReportChunkResponse(
        Integer order,
        String questionToPic,
        String answer,
        String summary,
        String feedback,
        List<Double> sentiment,
        String intention,
        String pause,
        String silence
) {}
