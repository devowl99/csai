package com.ssafy.a405.backend.controller.report;

import com.ssafy.a405.backend.dto.request.report.ReportChunkCallbackRequest;
import com.ssafy.a405.backend.dto.request.report.ReportCompleteCallbackRequest;
import com.ssafy.a405.backend.service.report.ReportCallbackService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
@RequestMapping("/internal/reports/callback")
@Tag(name = "AI", description = "AI 서버 보고서 청크 콜백 API")
public class ReportCallbackController {

    private final ReportCallbackService reportCallbackService;

    @PostMapping("/chunks")
    @Operation(
            summary = "AI 보고서 청크 수신",
            description = "AI 서버에서 생성된 보고서 청크(질문/답변/피드백)를 전달받아 저장합니다."
    )
    @ApiResponses(value = {
            @ApiResponse(responseCode = "200", description = "보고서 청크 저장 성공"),
            @ApiResponse(responseCode = "400", description = "잘못된 요청 데이터"),
            @ApiResponse(responseCode = "401", description = "유효하지 않은 내부 토큰"),
            @ApiResponse(responseCode = "500", description = "서버 내부 오류")
    })
    public ResponseEntity<Void> receiveChunk(
            @RequestBody ReportChunkCallbackRequest request
    ) {
        reportCallbackService.handleChunk(request);
        return ResponseEntity.ok().build();
    }


    @PostMapping("/complete")
    @Operation(
            summary = "AI 보고서 생성 완료 알림",
            description = "AI 서버에서 특정 세션의 보고서 생성이 완료되었음을 알립니다."
    )
    @ApiResponses(value = {
            @ApiResponse(responseCode = "200", description = "보고서 완료 처리 성공"),
            @ApiResponse(responseCode = "400", description = "잘못된 요청 데이터"),
            @ApiResponse(responseCode = "401", description = "유효하지 않은 내부 토큰"),
            @ApiResponse(responseCode = "500", description = "서버 내부 오류")
    })
    public ResponseEntity<Void> completeReport(
            @RequestBody ReportCompleteCallbackRequest request
    ) {
        reportCallbackService.handleComplete(request);
        return ResponseEntity.ok().build();
    }
}
