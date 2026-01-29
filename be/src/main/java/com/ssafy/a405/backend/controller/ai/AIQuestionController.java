package com.ssafy.a405.backend.controller.ai;

import com.ssafy.a405.backend.service.ai.AIQuestionService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/groups/{groupId}/questions")
@Tag(name = "AI", description = "AI 질문 생성 API")
public class AIQuestionController {

    private final AIQuestionService aiQuestionService;

    @PostMapping
    @Operation(
            summary = "AI 질문 생성 요청",
            description = "그룹이 선택한 직무 및 직무 역량을 기반으로 AI 질문 생성을 비동기로 요청합니다."
    )
    @ApiResponses(value = {
            @ApiResponse(responseCode = "202", description = "AI 질문 생성 요청 성공"),
            @ApiResponse(responseCode = "404", description = "존재하지 않는 그룹"),
            @ApiResponse(responseCode = "500", description = "서버 내부 오류")
    })
    public ResponseEntity<Void> generateQuestions(@PathVariable Long groupId) {
        aiQuestionService.generateQuestions(groupId);
        return ResponseEntity.accepted().build(); // 202
    }
}
