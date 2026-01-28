package com.ssafy.a405.backend.dto.request.group;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.util.List;

@Getter
@NoArgsConstructor
public class CreateGroupRequest {
    @NotBlank(message = "그룹 제목은 필수입니다.")
    private String title;

    private String description;

    @NotNull(message = "최대 인원은 필수입니다.")
    @Min(value = 2, message = "최대 인원은 2명 이상이어야 합니다.")
    private Integer maxMembers;

    @NotEmpty(message = "직무는 최소 1개 이상 선택해야 합니다.")
    private List<Long> jobIds;
}
