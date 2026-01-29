package com.ssafy.a405.backend.dto.request.group;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@NoArgsConstructor
@Schema(description = "메모 수정 요청")
public class UpdateMemoRequest {
    @Schema(description = "메모 내용", example = "수정된 메모 내용입니다.")
    @NotBlank(message = "메모 내용을 입력해주세요.")
    private String content;
}
