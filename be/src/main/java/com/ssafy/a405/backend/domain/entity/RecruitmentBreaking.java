package com.ssafy.a405.backend.domain.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@NoArgsConstructor
@Entity
@Table(name = "recruitment_breaking")
public class RecruitmentBreaking {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "breaking_id")
    private Long id;

    @Column(name = "company_name")
    private String companyName;

    @Column(name = "job_name")
    private String jobName;

    @Column(name = "start_date")
    private LocalDateTime startDate;

    @Column(name = "last_date")
    private LocalDateTime lastDate;

    private String region;

    @Column(name = "company_size")
    private String companySize;

    @Column(name = "recruit_url")
    private String recruitUrl;
}
