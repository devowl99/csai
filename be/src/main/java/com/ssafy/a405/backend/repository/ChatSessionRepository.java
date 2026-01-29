package com.ssafy.a405.backend.repository;

import com.ssafy.a405.backend.domain.entity.Session;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ChatSessionRepository extends JpaRepository<Session, Long> {
}
