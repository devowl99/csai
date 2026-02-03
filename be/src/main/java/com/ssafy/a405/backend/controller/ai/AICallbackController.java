package com.ssafy.a405.backend.controller.ai;

import com.ssafy.a405.backend.dto.request.ai.AIQuestionCallbackRequest;
import com.ssafy.a405.backend.service.ai.AIQuestionCallbackService;
import com.ssafy.a405.backend.service.ai.AITopicCallbackService;
import com.ssafy.a405.backend.dto.request.ai.AITopicCallbackRequest;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@Slf4j
@RestController
@RequiredArgsConstructor
@RequestMapping("/api/ai/callback")
@Tag(name = "AI", description = "AI 서버 콜백 API")
public class AICallbackController {

    private final AITopicCallbackService topicCallbackService;
    private final AIQuestionCallbackService questionCallbackService;

    // AI Topic 콜백
    @PostMapping("/topics")
    @Operation(
            summary = "AI 주제 생성 콜백",
            description = "AI 서버에서 생성된 주제 목록을 전달받아 저장합니다."
    )
    @ApiResponses(value = {
            @ApiResponse(responseCode = "200", description = "AI 주제 콜백 처리 성공"),
            @ApiResponse(responseCode = "400", description = "잘못된 요청 데이터"),
            @ApiResponse(responseCode = "401", description = "유효하지 않은 내부 토큰"),
            @ApiResponse(responseCode = "500", description = "서버 내부 오류")
    })
    public ResponseEntity<Void> topicCallback(
            @RequestBody AITopicCallbackRequest request
    ) {
        log.info("AI 서버로부터 콜백 수신: groupId={}, status={}", request.groupId(), request.status());        // 로그 추가
        topicCallbackService.handle(request);
        return ResponseEntity.ok().build();
    }


    // AI Question 콜백
    @PostMapping("/questions")
    @Operation(
            summary = "AI 질문 생성 콜백",
            description = "AI 서버에서 생성된 질문 목록을 전달받아 저장합니다."
    )
    @ApiResponses(value = {
            @ApiResponse(responseCode = "200", description = "AI 질문 콜백 처리 성공"),
            @ApiResponse(responseCode = "400", description = "잘못된 요청 데이터"),
            @ApiResponse(responseCode = "401", description = "유효하지 않은 내부 토큰"),
            @ApiResponse(responseCode = "500", description = "서버 내부 오류")
    })
    public ResponseEntity<Void> questionCallback(
            @RequestBody AIQuestionCallbackRequest request
    ) {
        questionCallbackService.handle(request);
        return ResponseEntity.ok().build();
    }
}
