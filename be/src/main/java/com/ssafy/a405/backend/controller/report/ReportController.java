package com.ssafy.a405.backend.controller.report;

import com.ssafy.a405.backend.domain.entity.User;
import com.ssafy.a405.backend.dto.response.report.ReportDetailResponse;
import com.ssafy.a405.backend.dto.response.report.SavedReportStatusResponse;
import com.ssafy.a405.backend.repository.UserRepository;
import com.ssafy.a405.backend.service.report.ReportService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@Tag(name = "Report", description = "보고서 상세보기 및 스크랩 API")
@RestController
@RequiredArgsConstructor
@RequestMapping("/api/reports")
public class ReportController {

    private final ReportService reportService;
    private final UserRepository userRepository;

    // 보고서 스크랩
    @PostMapping("/{reportId}/scrap")
    @Operation(
            summary = "보고서 스크랩",
            description = "현재 로그인한 사용자가 보고서를 스크랩합니다. 이미 스크랩된 경우에도 성공 처리됩니다."
    )
    @ApiResponses(value = {
            @ApiResponse(responseCode = "200", description = "스크랩 성공"),
            @ApiResponse(responseCode = "401", description = "인증되지 않은 사용자"),
            @ApiResponse(responseCode = "404", description = "사용자 또는 보고서를 찾을 수 없음"),
            @ApiResponse(responseCode = "500", description = "서버 내부 오류")
    })
    public ResponseEntity<?> scrapReport(@PathVariable Long reportId) {

        try {
            User user = getCurrentUser();
            reportService.save(user, reportId);
            return ResponseEntity.ok().build();
        } catch (IllegalStateException e) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(error("인정되지 않은 사용자입니다."));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(error(e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(error("서버 내부 오류가 발생했습니다."));
        }
    }


    // 보고서 스크랩 취소
    @DeleteMapping("/{reportId}/scrap")
    @Operation(
            summary = "보고서 스크랩 취소",
            description = "현재 로그인한 사용자의 보고서 스크랩을 취소합니다. 스크랩이 없어도 성공 처리됩니다."
    )
    @ApiResponses(value = {
            @ApiResponse(responseCode = "200", description = "스크랩 취소 성공"),
            @ApiResponse(responseCode = "401", description = "인증되지 않은 사용자"),
            @ApiResponse(responseCode = "404", description = "사용자를 찾을 수 없음"),
            @ApiResponse(responseCode = "500", description = "서버 내부 오류")
    })
    public ResponseEntity<?> cancelScrap(@PathVariable Long reportId) {
        try {
            User user = getCurrentUser();
            reportService.cancel(user, reportId);
            return ResponseEntity.ok().build();
        } catch (IllegalStateException e) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(error("인증되지 않은 사용자입니다."));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(error(e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(error("서버 내부 오류가 발생했습니다."));
        }
    }


    // 보고서 스크랩 여부 받아오기
    @GetMapping("/{reportId}/scrap")
    @Operation(
            summary = "보고서 스크랩 여부 확인",
            description = "현재 로그인한 사용자가 해당 보고서를 스크랩했는지 여부를 조회합니다."
    )
    @ApiResponses(value = {
            @ApiResponse(responseCode = "200", description = "조회 성공"),
            @ApiResponse(responseCode = "401", description = "인증되지 않은 사용자"),
            @ApiResponse(responseCode = "404", description = "사용자를 찾을 수 없음"),
            @ApiResponse(responseCode = "500", description = "서버 내부 오류")
    })
    public ResponseEntity<?> checkScrap(@PathVariable Long reportId) {
        try {
            User user = getCurrentUser();
            boolean scrapped = reportService.isSaved(user, reportId);
            return ResponseEntity.ok(new SavedReportStatusResponse(scrapped));
        } catch (IllegalStateException e) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(error("인증되지 않은 사용자입니다."));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(error(e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(error("서버 내부 오류가 발생했습니다."));
        }
    }


    // 보고서 상세보기
    @GetMapping("/{reportId}")
    @Operation(
            summary = "보고서 상세 조회",
            description = "특정 보고서와 해당 보고서에 포함된 모든 청크 정보를 조회합니다."
    )
    @ApiResponses(value = {
            @ApiResponse(responseCode = "200", description = "보고서 조회 성공"),
            @ApiResponse(responseCode = "404", description = "보고서를 찾을 수 없음"),
            @ApiResponse(responseCode = "500", description = "서버 내부 오류")
    })
    public ResponseEntity<ReportDetailResponse> getReportDetail(
            @PathVariable Long reportId
    ) {
        ReportDetailResponse response =
                reportService.getReportDetail(reportId);

        return ResponseEntity.ok(response);
    }



    // ======================== 공통 매서드 ==========================

    // 현재 유저 가져오기
    private User getCurrentUser() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();

        if (authentication == null || !authentication.isAuthenticated()) {
            throw new IllegalStateException("인증되지 않은 사용자입니다.");
        }

        String email = authentication.getName();

        return userRepository.findByEmailAndDeletedAtIsNull(email)
                .orElseThrow(() -> new IllegalArgumentException("사용자를 찾을 수 없습니다."));
    }

    // 에러 매핑
    private Map<String, Object> error(String message) {
        return Map.of(
                "success", false,
                "message", message
        );
    }
}
