package com.ssafy.a405.backend.dto.response.job;

import com.ssafy.a405.backend.domain.entity.Job;
import io.swagger.v3.oas.annotations.media.Schema;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;

@Getter
@Builder
@AllArgsConstructor(access = AccessLevel.PRIVATE)
@Schema(description = "직무 카테고리 응답")
public class JobResponse {
    @Schema(description = "직무 ID", example = "1")
    private Long id;

    @Schema(description = "직무명 (세분류)", example = "정보기술전략")
    private String name;

    @Schema(description = "대분류", example = "정보통신")
    private String highLevel;

    @Schema(description = "중분류", example = "정보기술")
    private String midLevel;

    @Schema(description = "소분류", example = "정보기술전략·계획")
    private String lowLevel;

    public static JobResponse from(Job job) {
        return JobResponse.builder()
                .id(job.getJobId())
                .name(job.getJobName())
                .highLevel(job.getHighLevel())
                .midLevel(job.getMidLevel())
                .lowLevel(job.getLowLevel())
                .build();
    }
}
