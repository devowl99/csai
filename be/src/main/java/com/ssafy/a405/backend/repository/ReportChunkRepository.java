package com.ssafy.a405.backend.repository;

import com.ssafy.a405.backend.domain.entity.ReportChunk;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ReportChunkRepository extends JpaRepository<ReportChunk, Long> {
    List<ReportChunk> findByReportIdOrderByOrderAsc(Long reportId);

    boolean existsByReport_IdAndOrder(Long reportId, Integer order);
}
