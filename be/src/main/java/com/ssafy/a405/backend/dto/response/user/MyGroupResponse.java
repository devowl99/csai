package com.ssafy.a405.backend.dto.response.user;

import java.time.LocalDateTime;

public record MyGroupResponse(
        String title,
        String description,
        LocalDateTime createdAt,
        LocalDateTime deletedAt,
        long memberCount,
        boolean isLeader
) {}
