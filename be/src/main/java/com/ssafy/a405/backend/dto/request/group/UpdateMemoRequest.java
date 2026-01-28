package com.ssafy.a405.backend.dto.request.group;

import jakarta.validation.constraints.NotBlank;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@NoArgsConstructor
public class UpdateMemoRequest {
    @NotBlank(message = "메모 내용을 입력해주세요.")
    private String content;
}
