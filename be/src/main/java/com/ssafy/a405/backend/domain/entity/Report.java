package com.ssafy.a405.backend.domain.entity;

import com.ssafy.a405.backend.domain.enums.ReportStatus;
import jakarta.persistence.*;
import java.time.LocalDateTime;

import lombok.*;

@Getter
@Setter
@AllArgsConstructor
@NoArgsConstructor
@Builder
@Entity
@Table(name = "reports")
public class Report {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "report_id")
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "session_id")
    private Session session;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "group_id")
    private StudyGroup group;

    @Enumerated(EnumType.STRING) // 보고서 상태 (CREATING, FAILED, COMPLETED 중 1)
    @Column(name = "status")
    private ReportStatus status;

//    @Lob
//    @Column(name = "content")
//    private String content;

    @Column(name = "created_at")
    private LocalDateTime createdAt;
}
