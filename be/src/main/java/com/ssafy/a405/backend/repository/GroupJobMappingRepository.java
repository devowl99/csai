package com.ssafy.a405.backend.repository;

import com.ssafy.a405.backend.domain.entity.GroupJobMapping;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface GroupJobMappingRepository
        extends JpaRepository<GroupJobMapping, Long> {

    List<GroupJobMapping> findByGroupId(Long groupId); // 그룹의 직업 매핑 정보 찾기
}
