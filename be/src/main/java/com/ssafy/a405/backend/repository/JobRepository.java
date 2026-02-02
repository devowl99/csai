package com.ssafy.a405.backend.repository;

import com.ssafy.a405.backend.domain.entity.Job;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface JobRepository extends JpaRepository<Job, Long> {
    /**
     * [Seeder용] 직무 계층 구조(대/중/소/세분류)를 기준으로 중복 존재 여부를 확인합니다.
     */
    Optional<Job> findByHighLevelAndMidLevelAndLowLevelAndJobName(String highLevel, String midLevel, String lowLevel,
            String jobName);
}
