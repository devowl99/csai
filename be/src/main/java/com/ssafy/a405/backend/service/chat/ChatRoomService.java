package com.ssafy.a405.backend.service.chat;

import com.ssafy.a405.backend.domain.entity.Session;
import com.ssafy.a405.backend.domain.entity.SessionParticipantStatus;
import com.ssafy.a405.backend.domain.entity.User;
import com.ssafy.a405.backend.repository.SessionParticipantStatusRepository;
import com.ssafy.a405.backend.repository.VideoSessionRepository;
import com.ssafy.a405.backend.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional
public class ChatRoomService {

    // 최대 4명 제한
    private static final int MAX_PARTICIPANTS = 4;

    private final VideoSessionRepository videoSessionRepository;
    private final SessionParticipantStatusRepository participantStatusRepository;
    private final UserRepository userRepository;

    // 세션 입장 처리
    // - 최대 4명 제한 체크
    // - 중복 입장 방지
    // - DB에 참가자 정보 저장
    // - 참가자 목록 반환 (userId -> nickname 매핑)
    public Map<Long, String> joinRoom(Long sessionId, Long userId) {
        // 세션 존재 확인
        Session session = videoSessionRepository.findById(sessionId)
                .orElseThrow(() -> new IllegalArgumentException("세션을 찾을 수 없습니다."));

        // 사용자 존재 확인
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("사용자를 찾을 수 없습니다."));

        // 최대 4명 제한 체크
        long currentCount = participantStatusRepository.countBySession_Id(sessionId);
        if (currentCount >= MAX_PARTICIPANTS) {
            throw new IllegalArgumentException("세션 참가 인원이 가득 찼습니다. (최대 " + MAX_PARTICIPANTS + "명)");
        }

        // 중복 입장 방지
        if (participantStatusRepository.existsBySession_IdAndUser_Id(sessionId, userId)) {
            throw new IllegalArgumentException("이미 참가 중인 세션입니다.");
        }

        // 참가자 정보 저장
        try {
            SessionParticipantStatus participant = new SessionParticipantStatus();
            participant.setSession(session);
            participant.setUser(user);
            participant.setMicOn(false);
            participant.setSpeakerOn(false);
            participant.setCameraOn(false);
            participant.setUpdatedAt(LocalDateTime.now());
            participantStatusRepository.save(participant);
        } catch (DataIntegrityViolationException e) {
            // DB Unique Constraint 위반 (동시성 문제로 인한 중복 입장)
            throw new IllegalArgumentException("이미 참가 중인 세션입니다.");
        }

        // 참가자 목록 조회 및 반환
        return getParticipantsWithNicknames(sessionId);
    }

    // 세션 퇴장 처리
    // - DB에서 참가자 정보 삭제
    // - 참가자 목록 반환
    public Map<Long, String> leaveRoom(Long sessionId, Long userId) {
        // 참가자 정보 삭제
        participantStatusRepository.deleteBySession_IdAndUser_Id(sessionId, userId);

        // 참가자 목록 조회 및 반환
        return getParticipantsWithNicknames(sessionId);
    }

    // 세션 참가자 목록 조회 (userId 리스트)
    @Transactional(readOnly = true)
    public List<Long> getParticipants(Long sessionId) {
        List<SessionParticipantStatus> participants = 
                participantStatusRepository.findBySession_Id(sessionId);
        
        return participants.stream()
                .map(p -> p.getUser().getId())
                .collect(Collectors.toList());
    }

    // 세션 참가자 목록 조회 (userId -> nickname 매핑)
    @Transactional(readOnly = true)
    public Map<Long, String> getParticipantsWithNicknames(Long sessionId) {
        List<SessionParticipantStatus> participants = 
                participantStatusRepository.findBySession_Id(sessionId);
        
        return participants.stream()
                .collect(Collectors.toMap(
                    p -> p.getUser().getId(),
                    p -> p.getUser().getNickname()
                ));
    }

    // 현재 사용자가 참여 중인 세션 ID 반환
    @Transactional(readOnly = true)
    public Long getCurrentSessionId(Long userId) {
        Optional<SessionParticipantStatus> participant = 
                participantStatusRepository.findByUser_Id(userId);
        return participant.map(p -> p.getSession().getId()).orElse(null);
    }

    // 특정 세션에 특정 사용자가 참여 중인지 확인
    @Transactional(readOnly = true)
    public boolean isParticipating(Long sessionId, Long userId) {
        return participantStatusRepository.existsBySession_IdAndUser_Id(sessionId, userId);
    }

    // 세션의 모든 참가자 삭제
    // 세션 종료 시 사용
    public void removeAllParticipants(Long sessionId) {
        participantStatusRepository.deleteBySession_Id(sessionId);
    }
}
