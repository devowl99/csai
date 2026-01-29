package com.ssafy.a405.backend.dto.response.group;

import com.ssafy.a405.backend.domain.entity.GroupMemo;
import io.swagger.v3.oas.annotations.media.Schema;
import lombok.AllArgsConstructor;
import lombok.Getter;

import java.time.LocalDateTime;

@Getter
@AllArgsConstructor(staticName = "of")
@Schema(description = "메모 상세 정보")
public class MemoResponse {
    @Schema(description = "메모 ID", example = "1")
    private Long memoId;

    @Schema(description = "작성자 ID", example = "10")
    private Long authorId;

    @Schema(description = "작성자 닉네임", example = "ssafy_user")
    private String authorNickname;

    @Schema(description = "메모 내용", example = "오늘 공부한 내용입니다.")
    private String content;

    @Schema(description = "생성 일시")
    private LocalDateTime createdAt;

    @Schema(description = "수정 일시")
    private LocalDateTime updatedAt;

    @Schema(description = "현재 사용자가 작성자인지 여부", example = "true")
    private boolean isOwner; // 조회하는 사람이 작성자인지 여부

    public static MemoResponse from(GroupMemo memo, Long currentUserId) {
        return MemoResponse.of(
                memo.getId(),
                memo.getAuthor().getId(),
                memo.getAuthor().getNickname(),
                memo.getContent(),
                memo.getCreatedAt(),
                memo.getUpdatedAt(),
                memo.getAuthor().getId().equals(currentUserId));
    }
}
