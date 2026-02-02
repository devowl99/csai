package com.ssafy.a405.backend.dto.request.ai;

import java.util.List;

public record AIQuestionCallbackRequest(
    Long groupId,
    String requestId,
    String status,  // SUCCESS or FAIL
    List<String> questions
) {}
