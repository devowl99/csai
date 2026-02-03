package com.ssafy.a405.backend.service.job;

import com.ssafy.a405.backend.dto.response.job.JobResponse;
import com.ssafy.a405.backend.repository.JobRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class JobService {

    private final JobRepository jobRepository;

    /**
     * 모든 직무 카테고리를 조회합니다.
     */
    public List<JobResponse> getAllJobs() {
        return jobRepository.findAll().stream()
                .map(JobResponse::from)
                .toList();
    }
}
