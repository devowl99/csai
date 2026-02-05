package com.ssafy.a405.backend.service.report;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ssafy.a405.backend.domain.entity.Report;
import com.ssafy.a405.backend.domain.entity.ReportChunk;
import com.ssafy.a405.backend.domain.entity.SavedReport;
import com.ssafy.a405.backend.domain.entity.User;
import com.ssafy.a405.backend.dto.response.report.MySavedReportResponse;
import com.ssafy.a405.backend.dto.response.report.ReportChunkResponse;
import com.ssafy.a405.backend.dto.response.report.ReportDetailResponse;
import com.ssafy.a405.backend.repository.ReportChunkRepository;
import com.ssafy.a405.backend.repository.ReportRepository;
import com.ssafy.a405.backend.repository.SavedReportRepository;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.Collections;
import java.util.List;

@Service
@RequiredArgsConstructor
public class ReportService {

    private final SavedReportRepository savedReportRepository;
    private final ReportRepository reportRepository;
    private final ReportChunkRepository reportChunkRepository;
    private final ObjectMapper objectMapper;

    // 유저가 저장한 보고서 조회 (그룹으로 필터링 가능)
    @Transactional
    public List<MySavedReportResponse> getMySavedReports(
            Long userId,
            Long groupId
    ) {
        // 그룹ID가 없다면 전체 저장된 보고서 담기
        // 그룹ID가 있다면 해당 그룹의 저장된 보고서 담기
        List<SavedReport> savedReports =
                (groupId == null)
                ? savedReportRepository.findByUserIdOrderByCreatedAtDesc(userId)
                : savedReportRepository
                        .findByUserIdAndReportGroupIdOrderByCreatedAtDesc(userId, groupId);


        return savedReports.stream()
                .map(this::toResponse)
                .toList();
    }

    private MySavedReportResponse toResponse(SavedReport savedReport) {
        Report report = savedReport.getReport();

        return new MySavedReportResponse(
                report.getId(),
                report.getGroup().getId(),
                report.getGroup().getTitle(),
                report.getCreatedAt(),
                savedReport.getCreatedAt()
        );
    }

    // 보고서 스크랩
    @Transactional
    public void save(User user, Long reportId) {

        // 이미 스크랩된 기록이 있다면 멈추기 (return)
        if (savedReportRepository.existsByUserIdAndReportId(user.getId(), reportId)) return;

        // 없는 보고서라면 예외 던지기
        Report report = reportRepository.findById(reportId)
                .orElseThrow(() -> new IllegalArgumentException("Report not found. id=" + reportId));

        //
        SavedReport savedReport = SavedReport.builder()
                .user(user)
                .report(report)
                .createdAt(LocalDateTime.now())
                .build();

        savedReportRepository.save(savedReport);
    }


    // 보고서 스크랩 취소 (delete)
    @Transactional
    public void cancel(User user, Long reportId) {
        savedReportRepository.findByUserIdAndReportId(user.getId(), reportId)
                .ifPresent(savedReportRepository::delete);
    }

    // 보고서 스크랩 여부 확인
    @Transactional(readOnly = true)
    public boolean isSaved(User user, Long reportId) {
        return savedReportRepository.existsByUserIdAndReportId(user.getId(), reportId);
    }

    // 보고서 상세보기
    @Transactional
    public ReportDetailResponse getReportDetail(Long reportId) {

        // Report 조회
        Report report = reportRepository.findById(reportId)
                .orElseThrow(() -> new IllegalArgumentException("Report not found. id=" + reportId));

        // 그룹명 조회
        String title = report.getGroup().getTitle();

        // ReportChunk 목록 조회 (정렬 포함)
        List<ReportChunk> chunks =
                reportChunkRepository.findByReportIdOrderByOrderAsc(reportId);

        // Chunk -> DTO 변환
        List<ReportChunkResponse> chunkResponses = chunks.stream()
                .map(this::toChunkResponse)
                .toList();

        // DTO 조립
        return new ReportDetailResponse(
                report.getId(),
                report.getStatus().name(),
                title,
                report.getCreatedAt(),
                chunkResponses
        );
    }


    // Chunk -> DTO 변환 메서드
    private ReportChunkResponse toChunkResponse(ReportChunk chunk) {
        return new ReportChunkResponse(
                chunk.getOrder(),
                chunk.getQuestionTopic(),
                chunk.getAnswer(),
                chunk.getSummary(),
                chunk.getFeedback(),
                parseSentiment(chunk.getSentiment()),
                chunk.getIntention(),
                chunk.getPause(),
                chunk.getSilence()
        );
    }

    // Sentiment를 JSON ARRAY(String)에서 List<Integer>로 파싱
    private List<Double> parseSentiment(String sentimentJson) {

        // 내용이 없다면 빈 리스트 반환
        if (sentimentJson == null || sentimentJson.isBlank()) return Collections.emptyList();

        try {
            // Double List로 파싱하여 반환
            return objectMapper.readValue(
                    sentimentJson,
                    new TypeReference<List<Double>>() {}
            );
        } catch (Exception e) {
            // JSON이 깨졌을 경우에도 조회 API 전체가 터지지 않도록 방어
            return Collections.emptyList();
        }
    }

}
