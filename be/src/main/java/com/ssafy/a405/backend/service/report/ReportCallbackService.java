package com.ssafy.a405.backend.service.report;

import com.ssafy.a405.backend.domain.entity.Report;
import com.ssafy.a405.backend.domain.entity.ReportChunk;
import com.ssafy.a405.backend.domain.entity.Session;
import com.ssafy.a405.backend.domain.entity.StudyGroup;
import com.ssafy.a405.backend.domain.enums.ReportStatus;
import com.ssafy.a405.backend.dto.request.report.ReportChunkCallbackRequest;
import com.ssafy.a405.backend.dto.request.report.ReportCompleteCallbackRequest;
import com.ssafy.a405.backend.repository.ReportChunkRepository;
import com.ssafy.a405.backend.repository.ReportRepository;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
@Slf4j
public class ReportCallbackService {

    private final ReportRepository reportRepository;
    private final ReportChunkRepository reportChunkRepository;

    @PersistenceContext
    private EntityManager em;

    /**
     * Report Chunk 수신
     */
    @Transactional
    public void handleChunk(ReportChunkCallbackRequest request) {

        // sessionId 기준으로 report 조회 (없다면 생성)
        Report report = reportRepository
                .findBySession_Id(request.sessionId())
                .orElseGet(() -> {
                    Report newReport = Report.builder()
                            .session(em.getReference(Session.class, request.sessionId()))
                            .group(em.getReference(StudyGroup.class, request.groupId()))
                            .status(ReportStatus.CREATING)
                            .createdAt(LocalDateTime.now())
                            .build();

                    log.info("[REPORT] Create new report. SessionId={}, groupId={}",
                        request.sessionId(),
                        request.groupId()
                    );

                    return reportRepository.save(newReport);
                });

        // 프록시 참조
        StudyGroup groupRef = em.getReference(StudyGroup.class, request.groupId());
        Session sessionRef = em.getReference(Session.class, request.sessionId());

        // Report Chunk 생성
        ReportChunk chunk = ReportChunk.builder()
                .report(report)
                .group(groupRef)
                .session(sessionRef)
                .order(request.order())
                .questionTopic(request.question_topic())
                .answer(request.answer())
                .summary(request.summary())
                .feedback(request.feedback())
                .sentiment(request.sentiment())
                .intention(request.intention())
                .build();

        reportChunkRepository.save(chunk);

        log.info(
                "[REPORT] Chunk saved. sesionId={}, order={}",
                request.sessionId(),
                request.order()
        );
    }

    /**
     * Report 생성 완료 신호 수신
     */
    @Transactional
    public void handleComplete(ReportCompleteCallbackRequest request) {

        reportRepository.findBySession_Id(request.sessionId())
                .ifPresent(report -> {
                    if ("SUCCESS".equalsIgnoreCase(request.status())) {
                        report.setStatus(ReportStatus.COMPLETED);
                    } else {
                        report.setStatus(ReportStatus.FAILED);
                    }

                    log.info(
                            "[REPORT] Report completed. sessionId={}, status={}",
                            request.sessionId(),
                            report.getStatus()
                    );
                });
    }


}
