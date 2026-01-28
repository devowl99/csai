package com.ssafy.a405.backend.dto.request.ai;

import java.util.List;

public record AITopicCallbackRequest(
        Long groupId,
        String requestId,
        String status,     // SUCCESS or FAIL
        List<String> topics
) {}
