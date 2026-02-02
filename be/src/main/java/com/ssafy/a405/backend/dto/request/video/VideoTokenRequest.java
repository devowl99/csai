package com.ssafy.a405.backend.dto.request.video;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@NoArgsConstructor
@Schema(description = "화상회의 토큰 발급 요청")
public class VideoTokenRequest {
    @Schema(description = "세션 ID", example = "1")
    private Long sessionId;
}
