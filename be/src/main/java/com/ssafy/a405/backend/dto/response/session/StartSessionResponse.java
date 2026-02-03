package com.ssafy.a405.backend.dto.response.session;

import com.ssafy.a405.backend.domain.enums.SessionStatus;
import io.swagger.v3.oas.annotations.media.Schema;
import lombok.AllArgsConstructor;
import lombok.Getter;

import java.time.LocalDateTime;

@Getter
@AllArgsConstructor
@Schema(description = "세션 시작 응답")
public class StartSessionResponse {
    
    @Schema(description = "세션 ID", example = "1")
    private Long sessionId;
    
    @Schema(description = "세션 상태", example = "LIVE")
    private SessionStatus status;
    
    @Schema(description = "세션 시작 시간")
    private LocalDateTime startTime;
    
    public static StartSessionResponse of(Long sessionId, SessionStatus status, LocalDateTime startTime) {
        return new StartSessionResponse(sessionId, status, startTime);
    }
}
