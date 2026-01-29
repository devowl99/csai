package com.ssafy.a405.backend.dto.request.group;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@NoArgsConstructor
@Schema(description = "메모 생성 요청")
public class CreateMemoRequest {
    @Schema(description = "메모 내용", example = "Spring Boot의 JPA 기초에 대해 학습했습니다.")
    @NotBlank(message = "메모 내용을 입력해주세요.")
    private String content;
}
