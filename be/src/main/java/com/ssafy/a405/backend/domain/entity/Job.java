package com.ssafy.a405.backend.domain.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@NoArgsConstructor
@Entity
@Table(name = "job")
public class Job {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "job_id")
    private Long id;

    @Column(name = "job_name")
    private String jobName;

    @Column(name = "high_level")
    private String highLevel;

    @Column(name = "mid_level")
    private String midLevel;

    @Column(name = "low_level")
    private String lowLevel;

}
