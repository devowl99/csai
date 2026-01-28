package com.ssafy.a405.backend.dto.response.group;

import com.ssafy.a405.backend.domain.entity.GroupMemo;
import lombok.AllArgsConstructor;
import lombok.Getter;

import java.time.LocalDateTime;

@Getter
@AllArgsConstructor(staticName = "of")
public class MemoResponse {
    private Long memoId;
    private Long authorId;
    private String authorNickname;
    private String content;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
    private boolean isOwner; // 조회하는 사람이 작성자인지 여부

    public static MemoResponse from(GroupMemo memo, Long currentUserId) {
        return MemoResponse.of(
                memo.getId(),
                memo.getAuthor().getId(),
                memo.getAuthor().getNickname(),
                memo.getContent(),
                memo.getCreatedAt(),
                memo.getUpdatedAt(),
                memo.getAuthor().getId().equals(currentUserId)
        );
    }
}
