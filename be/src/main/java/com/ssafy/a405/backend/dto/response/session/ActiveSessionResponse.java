package com.ssafy.a405.backend.dto.response.session;

import com.ssafy.a405.backend.domain.enums.SessionStatus;
import io.swagger.v3.oas.annotations.media.Schema;
import lombok.AllArgsConstructor;
import lombok.Getter;

import java.time.LocalDateTime;

@Getter
@AllArgsConstructor
@Schema(description = "활성 세션 조회 응답")
public class ActiveSessionResponse {
    
    @Schema(description = "세션 ID", example = "1")
    private Long sessionId;
    
    @Schema(description = "세션 상태", example = "LIVE")
    private SessionStatus status;
    
    @Schema(description = "세션 시작 시간")
    private LocalDateTime startTime;
    
    @Schema(description = "세션 호스트 ID", example = "10")
    private Long hostId;
    
    @Schema(description = "세션 호스트 닉네임", example = "host_user")
    private String hostNickname;
    
    @Schema(description = "세션 참가자 수", example = "3")
    private long participantCount;
    
    public static ActiveSessionResponse of(Long sessionId, SessionStatus status, LocalDateTime startTime, 
                                          Long hostId, String hostNickname, long participantCount) {
        return new ActiveSessionResponse(sessionId, status, startTime, hostId, hostNickname, participantCount);
    }
}
