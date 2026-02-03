package com.ssafy.a405.backend.service.report;

import com.ssafy.a405.backend.domain.entity.Report;
import com.ssafy.a405.backend.domain.entity.SavedReport;
import com.ssafy.a405.backend.dto.response.report.MySavedReportResponse;
import com.ssafy.a405.backend.repository.SavedReportRepository;
import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
@RequiredArgsConstructor
public class ReportService {

    private final SavedReportRepository savedReportRepository;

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
}
