package com.ssafy.a405.backend.dto.response.group;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.AllArgsConstructor;
import lombok.Getter;

@Getter
@AllArgsConstructor(staticName = "of")
@Schema(description = "그룹 생성 성공 응답")
public class CreateGroupResponse {
    @Schema(description = "생성된 그룹 ID", example = "1")
    private Long groupId;
}
