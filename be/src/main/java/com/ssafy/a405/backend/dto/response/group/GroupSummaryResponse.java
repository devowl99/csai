package com.ssafy.a405.backend.dto.response.group;

import lombok.AllArgsConstructor;
import lombok.Getter;

import java.util.List;

@Getter
@AllArgsConstructor(staticName = "of")
public class GroupSummaryResponse {
    private Long groupId;
    private String title;
    private String description;
    private String leaderName;
    private int currentMemberCount;
    private int maxMemberCount;
    private boolean recruiting; // 모집 중 여부
    private List<String> jobTags; // 직무 태그 (세분류 기준)
}
