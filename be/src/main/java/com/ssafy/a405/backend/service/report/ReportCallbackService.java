package com.ssafy.a405.backend.service.report;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ssafy.a405.backend.domain.entity.*;
import com.ssafy.a405.backend.domain.enums.NotificationType;
import com.ssafy.a405.backend.domain.enums.ReportStatus;
import com.ssafy.a405.backend.dto.request.report.ReportChunkCallbackRequest;
import com.ssafy.a405.backend.dto.request.report.ReportCompleteCallbackRequest;
import com.ssafy.a405.backend.repository.GroupMemberRepository;
import com.ssafy.a405.backend.repository.ReportChunkRepository;
import com.ssafy.a405.backend.repository.ReportRepository;
import com.ssafy.a405.backend.service.notification.NotificationService;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
@Slf4j
public class ReportCallbackService {

    private final ReportRepository reportRepository;
    private final ReportChunkRepository reportChunkRepository;
    private final GroupMemberRepository groupMemberRepository;
    private final NotificationService notificationService;
    private final ObjectMapper objectMapper = new ObjectMapper();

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
                            .status(ReportStatus.COMPLETED)
                            .createdAt(LocalDateTime.now())
                            .build();

                    log.info("[REPORT] Create new report. SessionId={}, groupId={}",
                            request.sessionId(),
                            request.groupId());

                    return reportRepository.save(newReport);
                });

        String sentimentJson = null;
        try {
            if (request.sentiment() != null) {
                sentimentJson = objectMapper.writeValueAsString(request.sentiment());
            }
        } catch (JsonProcessingException e) {
            log.error("[REPORT] Failed to serialize sentiment list", e);
            sentimentJson = "[]"; // 실패 시 빈 배열 저장
        }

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
                .sentiment(sentimentJson)
                .intention(request.intention())
                .pause(request.pause())
                .silence(request.silence())
                .build();

        reportChunkRepository.save(chunk);

        log.info(
                "[REPORT] Chunk saved. sesionId={}, order={}",
                request.sessionId(),
                request.order());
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

                        // 1. 그룹 멤버들에게 알림 발송
                        List<GroupMember> members = groupMemberRepository
                                .findAllByGroupIdWithUserOrderByRoleAndJoinedAt(report.getGroup().getId());

                        String groupTitle = report.getGroup().getTitle();
                        String message = String.format("'%s' 그룹의 새로운 AI 분석 보고서가 도착했습니다.", groupTitle);
                        Long reportId = report.getId();

                        // 트랜잭션 커밋 완료 후에 알림 발송 (커밋 전 알림 수신 후 빠른 상세 조회 시의 정합성 보장)
                        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                            @Override
                            public void afterCommit() {
                                for (GroupMember member : members) {
                                    notificationService.sendSystemNotification(
                                            member.getUser(),
                                            NotificationType.REPORT_READY,
                                            message,
                                            reportId);
                                }
                            }
                        });
                    } else {
                        report.setStatus(ReportStatus.FAILED);
                    }

                    log.info(
                            "[REPORT] Report completed. sessionId={}, status={}",
                            request.sessionId(),
                            report.getStatus());
                });
    }

}
