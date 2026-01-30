package com.ssafy.a405.backend.dto.response.ai;

import com.ssafy.a405.backend.domain.entity.AIQuestion;
import lombok.Builder;

/**
 * AI 질문 응답 DTO
 */
@Builder
public record AIQuestionResponse(
        Long questionId,
        String content
) {

    public static AIQuestionResponse from(AIQuestion question) {
        return AIQuestionResponse.builder()
                .questionId(question.getId())
                .content(question.getQuestion())
                .build();
    }
}
