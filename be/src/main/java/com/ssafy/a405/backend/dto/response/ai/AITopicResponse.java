package com.ssafy.a405.backend.dto.response.ai;

import com.ssafy.a405.backend.domain.entity.AITopic;
import lombok.Builder;

/**
 * AI 주제 응답 DTO
 */
@Builder
public record AITopicResponse (
        Long topicId,
        String content
) {

    public static AITopicResponse from(AITopic topic) {
        return AITopicResponse.builder()
                .topicId(topic.getId())
                .content(topic.getTopic())
                .build();
    }
}
