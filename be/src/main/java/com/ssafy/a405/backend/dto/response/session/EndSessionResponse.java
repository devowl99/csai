package com.ssafy.a405.backend.dto.response.session;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.AllArgsConstructor;
import lombok.Getter;

import java.time.LocalDateTime;

@Getter
@AllArgsConstructor
@Schema(description = "세션 종료 응답")
public class EndSessionResponse {
    
    @Schema(description = "세션 ID", example = "1")
    private Long sessionId;
    
    @Schema(description = "세션 종료 시간")
    private LocalDateTime endTime;
    
    public static EndSessionResponse of(Long sessionId, LocalDateTime endTime) {
        return new EndSessionResponse(sessionId, endTime);
    }
}
