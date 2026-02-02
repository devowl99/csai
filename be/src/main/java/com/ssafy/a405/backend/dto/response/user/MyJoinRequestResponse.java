package com.ssafy.a405.backend.dto.response.user;

import com.ssafy.a405.backend.domain.enums.JoinStatus;

import java.time.LocalDateTime;

public record MyJoinRequestResponse(
        // 그룹 정보
        Long groupId,
        String title,
        String description,
        LocalDateTime groupCreatedAt,

        // 요청 정보
        JoinStatus joinStatus,
        LocalDateTime requestedAt,
        LocalDateTime decidedAt
) {
}
