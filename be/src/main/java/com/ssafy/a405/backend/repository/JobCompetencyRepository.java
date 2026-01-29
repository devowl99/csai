package com.ssafy.a405.backend.repository;

import com.ssafy.a405.backend.domain.entity.Job;
import com.ssafy.a405.backend.domain.entity.JobCompetency;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;

public interface JobCompetencyRepository
        extends JpaRepository<JobCompetency, Long> {

    // 직무 별 직무역량 찾기
    List<JobCompetency> findByJob_JobId(Long jobId); // 직무 별 직무역량 찾기

    // 직무 아이디 리스트에 들어있는 직무들과 연관된 직무역량 찾기
    List<JobCompetency> findByJob_JobIdIn(Collection<Long> jobIds);

    /**
     * [Seeder용] 특정 직무에 이미 동일한 역량 내용이 존재하는지 확인합니다.
     */
    boolean existsByJobAndContent(Job job, String content);
}
