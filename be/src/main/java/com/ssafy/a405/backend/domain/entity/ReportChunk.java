package com.ssafy.a405.backend.domain.entity;

import jakarta.persistence.*;
import lombok.*;

@Getter
@Setter
@Builder
@AllArgsConstructor
@NoArgsConstructor
@Entity
@Table(name = "report_chunk")
public class ReportChunk {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "chunk_id")
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "report_id", nullable = false)
    private Report report;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "group_id", nullable = false)
    private StudyGroup group;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "session_id", nullable = false)
    private Session session;

    @Column(name = "chunk_order") // 보고서 내 청크 순서
    private Integer order;

    @Lob
    @Column(name = "question_topic", columnDefinition = "TEXT") // 질문/주제 내용
    private String questionTopic;

    @Lob
    @Column(name = "answer", columnDefinition = "TEXT") // 유저 답변
    private String answer;

    @Lob
    @Column(name = "summary", columnDefinition = "TEXT") // 답변 요약
    private String summary;

    @Lob
    @Column(name = "feedback", columnDefinition = "TEXT") // 피드백
    private String feedback;

    @Column(name = "sentiment", columnDefinition = "JSON") // 감성분석
    private String sentiment;

    @Lob
    @Column(name = "intention", columnDefinition = "TEXT") // 의도분석
    private String intention;

    @Lob
    @Column(name = "pause", columnDefinition = "TEXT") // 멈춤횟수
    private String pause;

    @Lob
    @Column(name = "silence", columnDefinition = "TEXT") // 정적비율
    private String silence;
}
