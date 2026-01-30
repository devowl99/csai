package com.ssafy.a405.backend.dto.response.video;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.AllArgsConstructor;
import lombok.Getter;

@Getter
@AllArgsConstructor
@Schema(description = "화상회의 토큰 발급 응답")
public class VideoTokenResponse {
    @Schema(description = "LiveKit Access Token", example = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...")
    private String token;
    
    @Schema(description = "LiveKit 서버 URL", example = "ws://localhost:8880")
    private String url;
    
    @Schema(description = "Room 이름 (세션 ID)", example = "1")
    private String roomName;
    
    public static VideoTokenResponse of(String token, String url, String roomName) {
        return new VideoTokenResponse(token, url, roomName);
    }
}
