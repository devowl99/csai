package com.ssafy.a405.backend.repository;

import com.ssafy.a405.backend.domain.entity.StudyGroup;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

public interface StudyGroupRepositoryCustom {
    Page<StudyGroup> findFilteredGroups(String high, String mid, String low, Long jobId, Pageable pageable);
}
