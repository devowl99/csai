package com.ssafy.a405.backend.dto.response.report;

import java.time.LocalDateTime;

public record MySavedReportResponse(

        Long reportId,

        Long groupId,
        String groupTitle,

        LocalDateTime reportCreatedAt, // 생성 일시
        LocalDateTime savedAt // 저장 일시
) { }
