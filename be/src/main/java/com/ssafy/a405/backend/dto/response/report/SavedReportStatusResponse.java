package com.ssafy.a405.backend.dto.response.report;

import io.swagger.v3.oas.annotations.media.Schema;

public record SavedReportStatusResponse(
        boolean scrapped
) { }
