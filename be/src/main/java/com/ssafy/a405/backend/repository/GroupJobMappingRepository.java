package com.ssafy.a405.backend.repository;

import com.ssafy.a405.backend.domain.entity.GroupJobMapping;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface GroupJobMappingRepository
        extends JpaRepository<GroupJobMapping, Long> {

    List<GroupJobMapping> findByGroupId(Long groupId); // 그룹의 직업 매핑 정보 찾기

    // 그룹 아이디로 매칭된 직업 찾기 (fetch join)
    @Query("""
            select gjm
            from GroupJobMapping gjm
            join fetch gjm.job j
            where gjm.group.id = :groupId
            """)
    List<GroupJobMapping> findByGroupIdWithJob(@Param("groupId") Long groupId);

    // 그룹에 매핑된 직무 ID 목록 조회(그룹 생성 직후 확인용, AI 서버 연동 시 jobId 전달용)
    @Query("""
                select gjm.job.jobId
                from GroupJobMapping gjm
                where gjm.group.id = :groupId
            """)
    List<Long> findJobIdsByGroupId(@Param("groupId") Long groupId);

    // 그룹에 매핑된 직무 이름(라벨) 목록 조회(그룹 상세 페이지 표시용)
    @Query("""
                select j.jobName
                from GroupJobMapping gjm
                join gjm.job j
                where gjm.group.id = :groupId
                order by j.jobId asc
            """)
    List<String> findJobNamesByGroupId(@Param("groupId") Long groupId);

    // 특정 그룹-직무 매핑 존재 여부 확인(중복 매핑 방지용)
    boolean existsByGroup_IdAndJob_JobId(Long groupId, Long jobId);

    // 그룹 삭제 시 매핑 정리 용도
    void deleteByGroup_Id(Long groupId);

    // 여러 그룹의 직무 매핑 정보를 한 번에 조회 (N+1 방지)
    @Query("select gjm from GroupJobMapping gjm join fetch gjm.job where gjm.group.id in :groupIds")
    List<GroupJobMapping> findAllByGroupIdsWithJob(List<Long> groupIds);
}
