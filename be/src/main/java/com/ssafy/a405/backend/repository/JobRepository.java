package com.ssafy.a405.backend.repository;

import com.ssafy.a405.backend.domain.entity.Job;
import org.springframework.data.jpa.repository.JpaRepository;

public interface JobRepository extends JpaRepository<Job, Long> {
}
