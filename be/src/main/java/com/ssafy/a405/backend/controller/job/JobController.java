package com.ssafy.a405.backend.controller.job;

import com.ssafy.a405.backend.dto.response.job.JobResponse;
import com.ssafy.a405.backend.service.job.JobService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/jobs")
@Tag(name = "직무", description = "직무 카테고리 조회 API")
public class JobController {

    private final JobService jobService;

    @GetMapping
    @Operation(summary = "직무 카테고리 목록 조회", description = "모든 직무 카테고리 목록을 조회합니다. 그룹 생성 및 필터링 시 활용됩니다.")
    public ResponseEntity<List<JobResponse>> getAllJobs() {
        return ResponseEntity.ok(jobService.getAllJobs());
    }
}
