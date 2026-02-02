package com.ssafy.a405.backend.repository;

import com.ssafy.a405.backend.domain.entity.SavedReport;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface SavedReportRepository extends JpaRepository<SavedReport, Long> {

    // 유저 아이디로 보고서 저장 기록을 저장날짜 내림차순으로 조회
    List<SavedReport> findByUserIdOrderByCreatedAtDesc(Long userId);

    // 유저 아이디와 그룹 아이디로 보고서 저장 기록을 저장날짜 내림차순으로 조회 (특정 그룹만)
    List<SavedReport> findByUserIdAndReportGroupIdOrderByCreatedAtDesc(Long userId, Long groupId);

}
