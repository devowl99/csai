package com.ssafy.a405.backend.dto.response.user;

import java.time.LocalDateTime;
import java.util.List;

public record MyGroupResponse(
        Long groupId,
        String title,
        String description,
        LocalDateTime createdAt,
        LocalDateTime deletedAt,
        long memberCount,
        Integer maxMembers,
        boolean isLeader,
        boolean hasActiveSession,
        List<String> jobTags
) {}
