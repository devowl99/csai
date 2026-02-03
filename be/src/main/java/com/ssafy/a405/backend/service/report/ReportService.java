package com.ssafy.a405.backend.service.report;

import com.ssafy.a405.backend.domain.entity.Report;
import com.ssafy.a405.backend.domain.entity.SavedReport;
import com.ssafy.a405.backend.domain.entity.User;
import com.ssafy.a405.backend.dto.response.report.MySavedReportResponse;
import com.ssafy.a405.backend.repository.ReportRepository;
import com.ssafy.a405.backend.repository.SavedReportRepository;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
public class ReportService {

    private final SavedReportRepository savedReportRepository;
    private final ReportRepository reportRepository;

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
}
