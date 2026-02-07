package com.ssafy.a405.backend.repository;

import com.ssafy.a405.backend.domain.entity.Report;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface ReportRepository extends JpaRepository<Report, Long> {

    // N+1 방지를 위해 Session과 Fetch Join하여 조회
    // 조건: 해당 그룹의 보고서 중 세션 종료 시간이 명시된 것만 (startTime 기준 내림차순)
    @Query("select r from Report r join fetch r.session s " +
            "where r.group.id = :groupId and s.endTime is not null " +
            "order by s.startTime desc")
    List<Report> findRecentByGroupIdWithSession(@Param("groupId") Long groupId, Pageable pageable);

    @Query(value = "select r from Report r join fetch r.session s " +
            "where r.group.id = :groupId and s.endTime is not null", countQuery = "select count(r) from Report r join r.session s "
                    +
                    "where r.group.id = :groupId and s.endTime is not null")
    Page<Report> findAllByGroupIdWithSession(@Param("groupId") Long groupId, Pageable pageable);

    @Query("select count(r) from Report r join r.session s where r.group.id = :groupId and s.endTime is not null")
    long countByGroupIdWithSession(@Param("groupId") Long groupId);

    // 세션ID로 보고서 찾기
    Optional<Report> findBySession_Id(Long sessionId);

    boolean existsBySession_Id(Long sessionId);


}
