package com.ssafy.a405.backend.dto.response.group;

import lombok.AllArgsConstructor;
import lombok.Getter;
import org.springframework.data.domain.Page;

import java.util.List;

@Getter
@AllArgsConstructor(staticName = "of")
public class MemoListResponse {
    private List<MemoResponse> memos;
    private int totalPages;
    private long totalElements;
    private int currentPage;
    private int size;

    public static MemoListResponse from(Page<MemoResponse> page) {
        return MemoListResponse.of(
                page.getContent(),
                page.getTotalPages(),
                page.getTotalElements(),
                page.getNumber(),
                page.getSize()
        );
    }
}
