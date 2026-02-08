package com.ssafy.a405.backend.service.session;

import com.ssafy.a405.backend.domain.entity.Session;
import com.ssafy.a405.backend.domain.entity.StudyGroup;
import com.ssafy.a405.backend.domain.entity.User;
import com.ssafy.a405.backend.domain.enums.SessionStatus;
import com.ssafy.a405.backend.dto.response.session.ActiveSessionResponse;
import com.ssafy.a405.backend.dto.response.session.EndSessionResponse;
import com.ssafy.a405.backend.dto.response.session.StartSessionResponse;
import com.ssafy.a405.backend.repository.VideoSessionRepository;
import com.ssafy.a405.backend.repository.StudyGroupRepository;
import com.ssafy.a405.backend.repository.UserRepository;
import com.ssafy.a405.backend.repository.SessionParticipantStatusRepository;
import com.ssafy.a405.backend.repository.GroupMemberRepository;
import com.ssafy.a405.backend.dto.response.chat.SystemMessage;
import com.ssafy.a405.backend.service.chat.ChatRoomService;
import com.ssafy.a405.backend.service.group.GroupAuthorizationService;
import com.ssafy.a405.backend.service.notification.NotificationService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional
public class SessionService {

    private final VideoSessionRepository videoSessionRepository;
    private final StudyGroupRepository studyGroupRepository;
    private final UserRepository userRepository;
    private final GroupAuthorizationService groupAuthorizationService;
    private final ChatRoomService chatRoomService;
    private final SimpMessagingTemplate messagingTemplate;
    private final SessionParticipantStatusRepository participantStatusRepository;
    private final GroupMemberRepository groupMemberRepository;
    private final NotificationService notificationService;

    /**
     * 세션 시작
     * - 그룹원 권한 확인
     * - 활성 세션 존재 여부 확인 (READY, LIVE 상태)
     * - 없으면 새 세션 생성 (READY → LIVE)
     * - startTime 설정
     */
    public StartSessionResponse startSession(Long groupId, Long hostId) {
        // 1. 그룹원 권한 확인
        groupAuthorizationService.assertMember(groupId, hostId);

        // 2. 그룹 조회
        StudyGroup group = studyGroupRepository.findActiveByIdWithLeader(groupId)
                .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 그룹입니다."));

        // 3. 호스트(사용자) 조회
        User host = userRepository.findByIdAndDeletedAtIsNull(hostId)
                .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 사용자입니다."));

        // 4. 활성 세션 존재 여부 확인
        List<SessionStatus> activeStatuses = List.of(SessionStatus.READY, SessionStatus.LIVE);
        if (videoSessionRepository.existsByGroup_IdAndSessionStatusIn(groupId, activeStatuses)) {
            throw new IllegalStateException("이미 활성 세션이 존재합니다.");
        }

        // 5. 새 세션 생성
        Session session = new Session();
        session.setGroup(group);
        session.setHost(host);
        session.setTitle(null); // 제목은 필요 없음
        session.setSessionStatus(SessionStatus.LIVE);
        session.setStartTime(LocalDateTime.now());
        session.setEndTime(null);

        Session savedSession = videoSessionRepository.save(session);

        log.info("세션 시작 완료: sessionId={}, groupId={}, hostId={}", 
                savedSession.getId(), groupId, hostId);

        // 6. 그룹 멤버들에게 SSE 이벤트 전송 (알림 토글에 표시되지 않음)
        groupMemberRepository.findAllByGroupIdWithUserOrderByRoleAndJoinedAt(groupId)
                .forEach(member -> {
                    notificationService.sendEventOnly(
                            member.getUser().getId(),
                            "session-started",
                            Map.of(
                                    "groupId", groupId,
                                    "sessionId", savedSession.getId(),
                                    "hostId", hostId,
                                    "hostNickname", host.getNickname(),
                                    "startTime", savedSession.getStartTime()
                            )
                    );
                    log.debug("Session started event sent to user: {}", member.getUser().getId());
                });

        return StartSessionResponse.of(
                savedSession.getId(),
                savedSession.getSessionStatus(),
                savedSession.getStartTime()
        );
    }

    /**
     * 활성 세션 조회
     * - 그룹원 권한 확인
     * - 활성 세션 조회 (READY, LIVE 상태)
     */
    @Transactional(readOnly = true)
    public ActiveSessionResponse getActiveSession(Long groupId, Long userId) {
        // 1. 그룹원 권한 확인
        groupAuthorizationService.assertMember(groupId, userId);

        // 2. 활성 세션 조회
        List<SessionStatus> activeStatuses = List.of(SessionStatus.READY, SessionStatus.LIVE);
        Session activeSession = videoSessionRepository
                .findByGroup_IdAndSessionStatusIn(groupId, activeStatuses)
                .orElse(null);

        if (activeSession == null) {
            return null;
        }

        // 3. 호스트 정보 조회 (LAZY 로딩)
        User host = activeSession.getHost();

        // 4. 참가자 수 조회
        long participantCount = participantStatusRepository.countBySession_Id(activeSession.getId());

        return ActiveSessionResponse.of(
                activeSession.getId(),
                activeSession.getSessionStatus(),
                activeSession.getStartTime(),
                host.getId(),
                host.getNickname(),
                participantCount
        );
    }

    /**
     * 세션 종료
     * - 호스트 권한 확인 (Session.hostId == userId)
     * - 세션 상태 변경 (LIVE → ENDED)
     * - endTime 설정
     * - 모든 참가자 삭제 (ChatRoomService.removeAllParticipants)
     * - LiveKit Room 삭제 (TODO: 구현 필요)
     * - STOMP 브로드캐스트로 참가자들에게 종료 알림 (TODO: 구현 필요)
     */
    public EndSessionResponse endSession(Long sessionId, Long userId) {
        // 1. 세션 조회
        Session session = videoSessionRepository.findById(sessionId)
                .orElseThrow(() -> new IllegalArgumentException("세션을 찾을 수 없습니다."));

        // 2. 호스트 권한 확인
        if (!session.getHost().getId().equals(userId)) {
            throw new IllegalArgumentException("세션 호스트만 종료할 수 있습니다.");
        }

        // 3. 세션이 이미 종료되었는지 확인
        if (session.getSessionStatus() == SessionStatus.ENDED || 
            session.getSessionStatus() == SessionStatus.CANCELED) {
            throw new IllegalStateException("이미 종료된 세션입니다.");
        }

        // 4. 세션 상태 변경 및 endTime 설정
        session.setSessionStatus(SessionStatus.ENDED);
        session.setEndTime(LocalDateTime.now());
        videoSessionRepository.save(session);

        // 5. 모든 참가자 삭제
        chatRoomService.removeAllParticipants(sessionId);

        // 6. STOMP 브로드캐스트로 참가자들에게 종료 알림
        SystemMessage endMessage = SystemMessage.end(sessionId, "세션이 종료되었습니다.");
        messagingTemplate.convertAndSend("/topic/room/" + sessionId, endMessage);

        // 7. 그룹 멤버들에게 SSE 이벤트 전송 (알림 토글에 표시되지 않음)
        Long groupId = session.getGroup().getId();
        groupMemberRepository.findAllByGroupIdWithUserOrderByRoleAndJoinedAt(groupId)
                .forEach(member -> {
                    notificationService.sendEventOnly(
                            member.getUser().getId(),
                            "session-ended",
                            Map.of(
                                    "groupId", groupId,
                                    "sessionId", sessionId
                            )
                    );
                    log.debug("Session ended event sent to user: {}", member.getUser().getId());
                });

        // 8. LiveKit Room 삭제 (TODO: 구현 필요)
        // RoomService를 사용하여 Room 삭제 또는 모든 참가자 강제 퇴장
        // 현재는 STOMP 브로드캐스트로 프론트엔드에서 처리하도록 함

        log.info("세션 종료 완료: sessionId={}, hostId={}", sessionId, userId);

        return EndSessionResponse.of(sessionId, session.getEndTime());
    }
}
