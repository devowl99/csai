package com.ssafy.a405.backend.dto.response.group;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.AllArgsConstructor;
import lombok.Getter;
import org.springframework.data.domain.Page;

import java.util.List;

@Getter
@AllArgsConstructor(staticName = "of")
@Schema(description = "메모 목록 응답 (페이징 포함)")
public class MemoListResponse {
    @Schema(description = "메모 목록")
    private List<MemoResponse> memos;

    @Schema(description = "전체 페이지 수", example = "5")
    private int totalPages;

    @Schema(description = "전체 요소 수", example = "45")
    private long totalElements;

    @Schema(description = "현재 페이지 번호 (0부터 시작)", example = "0")
    private int currentPage;

    @Schema(description = "페이지 당 요소 수", example = "10")
    private int size;

    public static MemoListResponse from(Page<MemoResponse> page) {
        return MemoListResponse.of(
                page.getContent(),
                page.getTotalPages(),
                page.getTotalElements(),
                page.getNumber(),
                page.getSize());
    }
}
