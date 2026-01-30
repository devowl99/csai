package com.ssafy.a405.backend.dto.request.group;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.util.List;

@Getter
@NoArgsConstructor
@Schema(description = "그룹 생성 요청")
public class CreateGroupRequest {
    @Schema(description = "그룹 제목", example = "Spring Boot 스터디")
    @NotBlank(message = "그룹 제목은 필수입니다.")
    private String title;

    @Schema(description = "그룹 상세 설명", example = "백엔드 개발 역량 강화를 위한 스터디 모임입니다.")
    private String description;

    @Schema(description = "최대 인원", example = "4")
    @NotNull(message = "최대 인원은 필수입니다.")
    @Min(value = 1, message = "최대 인원은 1명 이상이어야 합니다.")
    @Max(value = 4, message = "최대 인원은 4명 이하이어야 합니다.")
    private Integer maxMembers;

    @Schema(description = "관련 직무 ID 목록", example = "[1, 2]")
    @NotEmpty(message = "직무는 최소 1개 이상 선택해야 합니다.")
    private List<Long> jobIds;
}
