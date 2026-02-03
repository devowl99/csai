package com.ssafy.a405.backend.dto.request.report;

public record ReportCompleteCallbackRequest(
        Long sessionId,
        String status // SUCCESS / FAIL
) {
}
