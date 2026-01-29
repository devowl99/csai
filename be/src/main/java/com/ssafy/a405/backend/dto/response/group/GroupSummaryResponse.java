package com.ssafy.a405.backend.dto.response.group;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.AllArgsConstructor;
import lombok.Getter;

import java.util.List;

@Getter
@AllArgsConstructor(staticName = "of")
@Schema(description = "그룹 목록 조회를 위한 요약 정보")
public class GroupSummaryResponse {
    @Schema(description = "그룹 ID", example = "1")
    private Long groupId;

    @Schema(description = "그룹 제목", example = "Spring Boot 스터디")
    private String title;

    @Schema(description = "그룹 상세 설명", example = "백엔드 개발 역량 강화")
    private String description;

    @Schema(description = "그룹장 닉네임", example = "leader_user")
    private String leaderName;

    @Schema(description = "현재 참여 인원", example = "3")
    private int currentMemberCount;

    @Schema(description = "최대 참여 가능 인원", example = "5")
    private int maxMemberCount;

    @Schema(description = "현재 모집 중 여부", example = "true")
    private boolean recruiting; // 모집 중 여부

    @Schema(description = "직무 태그 목록", example = "[\"Spring Boot\", \"MySQL\"]")
    private List<String> jobTags; // 직무 태그 (세분류 기준)
}
