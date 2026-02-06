package com.ssafy.a405.backend.dto.response.report;

import java.time.LocalDateTime;
import java.util.List;

public record ReportDetailResponse(
        Long reportId,
        String status,
        String title,
        LocalDateTime createdAt,
        List<ReportChunkResponse> chunks
) {}
