package com.ssafy.a405.backend.repository;

import com.ssafy.a405.backend.domain.entity.JobCompetency;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface JobCompetencyRepository
        extends JpaRepository<JobCompetency, Long> {

//    List<JobCompetency> findByJobId(Long jobId);
    List<JobCompetency> findByJob_JobId(Long jobId); // 직무 별 직무역량 찾기

}
