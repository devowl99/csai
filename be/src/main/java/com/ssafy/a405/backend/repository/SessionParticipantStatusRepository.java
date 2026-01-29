package com.ssafy.a405.backend.repository;

import com.ssafy.a405.backend.domain.entity.SessionParticipantStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface SessionParticipantStatusRepository extends JpaRepository<SessionParticipantStatus, Long> {

    
    // 특정 세션의 참가자 수 조회
    // 최대 4명 제한 체크용
    long countBySession_Id(Long sessionId);

    // 특정 세션에 특정 사용자가 참가 중인지 확인
    // 중복 입장 방지용
    boolean existsBySession_IdAndUser_Id(Long sessionId, Long userId);

    // 특정 세션의 참가자 목록 조회
    // 참가자 목록 브로드캐스트용
    List<SessionParticipantStatus> findBySession_Id(Long sessionId);

    // 특정 세션의 특정 사용자 조회
    // 참가자 상태 업데이트용
    Optional<SessionParticipantStatus> findBySession_IdAndUser_Id(Long sessionId, Long userId);

    // 특정 세션의 특정 사용자 삭제
    // 퇴장 처리용
    void deleteBySession_IdAndUser_Id(Long sessionId, Long userId);

    // 특정 세션의 모든 참가자 삭제
    // 세션 종료 시 정리용
    void deleteBySession_Id(Long sessionId);

    // 특정 사용자가 참여 중인 세션 조회
    // 다른 방 자동 퇴장 처리용
    Optional<SessionParticipantStatus> findByUser_Id(Long userId);
}
