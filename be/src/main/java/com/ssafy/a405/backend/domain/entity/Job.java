package com.ssafy.a405.backend.domain.entity;

import jakarta.persistence.*;
import lombok.*;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
@Entity
@Table(name = "job")
public class Job {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "job_id")
    private Long jobId;

    @Column(name = "job_name")
    private String jobName;

    @Column(name = "high_level")
    private String highLevel;

    @Column(name = "mid_level")
    private String midLevel;

    @Column(name = "low_level")
    private String lowLevel;
}
