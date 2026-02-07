package com.ssafy.a405.backend.service.group;

import com.ssafy.a405.backend.domain.entity.*;
import com.ssafy.a405.backend.domain.enums.GroupRole;
import com.ssafy.a405.backend.domain.enums.JoinStatus;
import com.ssafy.a405.backend.domain.enums.NotificationType;
import com.ssafy.a405.backend.dto.request.group.CreateGroupRequest;
import com.ssafy.a405.backend.dto.response.group.GroupPageResponse;
import com.ssafy.a405.backend.dto.response.group.GroupSummaryResponse;
import com.ssafy.a405.backend.repository.*;
import com.ssafy.a405.backend.service.notification.NotificationService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional
@Slf4j
public class GroupService {

        private final StudyGroupRepository studyGroupRepository;
        private final GroupMemberRepository groupMemberRepository;
        private final GroupJobMappingRepository groupJobMappingRepository;
        private final GroupMemoRepository groupMemoRepository;
        private final UserRepository userRepository;
        private final JobRepository jobRepository;
        private final ReportRepository reportRepository;
        private final GroupAuthorizationService groupAuthorizationService;
        private final GroupJoinRequestRepository groupJoinRequestRepository;
        private final NotificationService notificationService;

        /**
         * 그룹 가입 신청
         */
        public void requestJoin(Long groupId, Long userId) {
                // 1) 신청자 조회
                User requester = userRepository.findById(userId)
                                .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 사용자입니다."));

                // 2) 그룹 조회
                StudyGroup group = studyGroupRepository.findActiveByIdWithLeader(groupId)
                                .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 그룹입니다."));

                // 3) 검증
                // - 이미 멤버인지
                if (groupMemberRepository.existsByGroup_IdAndUser_Id(groupId, userId)) {
                        throw new IllegalArgumentException("이미 가입된 그룹입니다.");
                }
                // - 이미 대기 중인 신청이 있는지
                if (groupJoinRequestRepository.existsByGroup_IdAndRequester_IdAndJoinStatus(groupId, userId,
                                JoinStatus.PENDING)) {
                        throw new IllegalArgumentException("이미 가입 승인 대기 중입니다.");
                }
                // - 정원 초과 여부
                long currentCount = groupMemberRepository.countByGroupId(groupId);
                if (currentCount >= group.getMaxMembers()) {
                        throw new IllegalArgumentException("그룹 정원이 가득 찼습니다.");
                }

                // 4) 신청서 저장
                GroupJoinRequest joinRequest = GroupJoinRequest.create(group, requester);
                groupJoinRequestRepository.save(joinRequest);

                // 5) 리더에게 알림 전송
                notificationService.send(
                                group.getLeader(),
                                requester,
                                NotificationType.JOIN_REQUEST,
                                String.format("%s님이 '%s' 그룹에 참여를 신청했습니다.", requester.getNickname(), group.getTitle()),
                                joinRequest.getId());
        }

        /**
         * 가입 신청 승인
         */
        public void approveJoinRequest(Long requestId, Long leaderUserId) {
                // 1) 신청서 조회
                GroupJoinRequest joinRequest = groupJoinRequestRepository.findById(requestId)
                                .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 신청서입니다."));

                // 2) 권한 체크 (리더인지)
                groupAuthorizationService.assertLeader(joinRequest.getGroup().getId(), leaderUserId);

                // 3) 상태 검증
                if (joinRequest.getJoinStatus() != JoinStatus.PENDING) {
                        throw new IllegalStateException("대기 중인 신청서만 처리할 수 있습니다.");
                }

                // 4) 정원 체크
                long currentCount = groupMemberRepository.countByGroupId(joinRequest.getGroup().getId());
                if (currentCount >= joinRequest.getGroup().getMaxMembers()) {
                        throw new IllegalArgumentException("그룹 정원이 가득 차서 승인할 수 없습니다.");
                }

                // 5) 승인 처리
                User leader = userRepository.getReferenceById(leaderUserId);
                joinRequest.approve(leader);

                // 6) 그룹 멤버 추가
                GroupMember newMember = GroupMember.create(joinRequest.getGroup(), joinRequest.getRequester(),
                                GroupRole.MEMBER);
                groupMemberRepository.save(newMember);

                // 7) 신청자에게 알림 전송
                notificationService.send(
                                joinRequest.getRequester(),
                                leader,
                                NotificationType.JOIN_APPROVED,
                                String.format("'%s' 그룹 가입 신청이 승인되었습니다!", joinRequest.getGroup().getTitle()),
                                joinRequest.getId());

                // 8) 신청자에게 SSE 이벤트 전송 (알림 토글에 표시되지 않음)
                notificationService.sendEventOnly(
                                joinRequest.getRequester().getId(),
                                "group-join-approved",
                                Map.of(
                                        "groupId", joinRequest.getGroup().getId(),
                                        "requestId", joinRequest.getId()
                                ));
                log.info("Group join approved event sent to user: {}", joinRequest.getRequester().getId());
        }

        /**
         * 가입 신청 거절
         */
        public void rejectJoinRequest(Long requestId, Long leaderUserId) {
                // 1) 신청서 조회
                GroupJoinRequest joinRequest = groupJoinRequestRepository.findById(requestId)
                                .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 신청서입니다."));

                // 2) 권한 체크
                groupAuthorizationService.assertLeader(joinRequest.getGroup().getId(), leaderUserId);

                // 3) 상태 검증
                if (joinRequest.getJoinStatus() != JoinStatus.PENDING) {
                        throw new IllegalStateException("대기 중인 신청서만 처리할 수 있습니다.");
                }

                // 4) 거절 처리
                User leader = userRepository.getReferenceById(leaderUserId);
                joinRequest.reject(leader);

                // 5) 신청자에게 알림 전송
                notificationService.send(
                                joinRequest.getRequester(),
                                leader,
                                NotificationType.JOIN_REJECTED,
                                String.format("'%s' 그룹 가입 신청이 거절되었습니다.", joinRequest.getGroup().getTitle()),
                                joinRequest.getId());

                // 6) 신청자에게 SSE 이벤트 전송 (알림 토글에 표시되지 않음)
                notificationService.sendEventOnly(
                                joinRequest.getRequester().getId(),
                                "group-join-rejected",
                                Map.of(
                                        "groupId", joinRequest.getGroup().getId(),
                                        "requestId", joinRequest.getId()
                                ));
                log.info("Group join rejected event sent to user: {}", joinRequest.getRequester().getId());
        }

        /**
         * 그룹 생성
         * - StudyGroup 저장
         * - GroupMember에 리더 등록
         * - GroupJobMapping(직무 다중 선택) 저장
         *
         * @return 생성된 groupId
         */
        public Long createGroup(CreateGroupRequest request, Long leaderUserId) {
                validateCreateRequest(request);

                // 1) 리더 조회
                User leader = userRepository.findById(leaderUserId)
                                .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 사용자입니다."));

                // 2) 그룹 생성/저장
                StudyGroup group = StudyGroup.create(
                                leader,
                                request.getTitle(),
                                request.getDescription(),
                                request.getMaxMembers());
                StudyGroup savedGroup = studyGroupRepository.save(group);

                // 3) 그룹 멤버에 리더 등록
                GroupMember leaderMember = GroupMember.create(savedGroup, leader, GroupRole.LEADER);
                groupMemberRepository.save(leaderMember);

                // 4) 직무 매핑 저장 (중복 제거)
                Set<Long> uniqueJobIds = new HashSet<>(request.getJobIds());
                for (Long jobId : uniqueJobIds) {
                        // 존재하지 않는 jobId면 나중에 flush 시점에 예외가 날 수 있으니,
                        // 여기서 존재 검증을 하고 싶으면 findById로 검증하는 방식도 가능
                        Job jobRef = jobRepository.getReferenceById(jobId);
                        GroupJobMapping mapping = GroupJobMapping.create(savedGroup, jobRef);
                        groupJobMappingRepository.save(mapping);
                }

                return savedGroup.getId();
        }

        /**
         * 그룹 상세 페이지 조회
         * - 권한 체크: 멤버 여부
         * - 그룹 정보, 리더, 멤버 목록, 직무 태그, 최근 메모 5개
         */
        @Transactional(readOnly = true)
        public GroupPageResponse getGroupPage(Long groupId, Long userId) {
                // 1) 권한 체크 (멤버만 가능)
                groupAuthorizationService.assertMember(groupId, userId);

                // 2) 그룹 조회 (+리더 fetch)
                StudyGroup group = studyGroupRepository.findActiveByIdWithLeader(groupId)
                                .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 그룹입니다."));

                // 3) 멤버 목록 조회
                List<GroupMember> members = groupMemberRepository
                                .findAllByGroupIdWithUserOrderByRoleAndJoinedAt(groupId);
                List<GroupPageResponse.MemberInfo> memberInfos = members.stream()
                                .map(m -> GroupPageResponse.MemberInfo.of(
                                                m.getUser().getId(),
                                                m.getUser().getNickname(),
                                                m.getRole().name(),
                                                m.getJoinedAt()))
                                .toList();

                // 4) 리더 정보 추출 (쿼리 결과의 0번째는 무조건 리더이거나, 로직상 리더가 있어야 함)
                // 안전하게 리더 필터링
                GroupPageResponse.LeaderInfo leaderInfo = GroupPageResponse.LeaderInfo.of(
                                group.getLeader().getId(),
                                group.getLeader().getNickname());

                // 5) 직무 태그 조회
                List<String> jobTags = groupJobMappingRepository.findJobNamesByGroupId(groupId);

                // 6) 최근 메모 조회 (최대 5개)
                Pageable pageable = PageRequest.of(0, 5); // Repository 쪽 쿼리 정렬 조건 확인 필요
                List<GroupMemo> recentMemos = groupMemoRepository.findRecentByGroupIdWithAuthor(groupId, pageable);
                List<GroupPageResponse.MemoPreview> memoPreviews = recentMemos.stream()
                                .map(memo -> GroupPageResponse.MemoPreview.of(
                                                memo.getId(),
                                                memo.getAuthor().getId(),
                                                memo.getAuthor().getNickname(),
                                                memo.getContent(),
                                                memo.getCreatedAt(),
                                                memo.getAuthor().getId().equals(userId) // 본인 작성 여부
                                ))
                                .toList();

                // 7) 최근 AI 분석 보고서 조회 (최대 5개)
                Pageable reportPageable = PageRequest.of(0, 5);
                List<Report> recentReports = reportRepository.findRecentByGroupIdWithSession(groupId, reportPageable);
                List<GroupPageResponse.ReportSummary> reportSummaries = recentReports.stream()
                                .map(r -> GroupPageResponse.ReportSummary.of(
                                                r.getId(),
                                                r.getSession().getTitle(),
                                                r.getSession().getStartTime(),
                                                r.getSession().getEndTime(),
                                                r.getCreatedAt()))
                                .toList();
                long totalReportCount = reportRepository.countByGroupIdWithSession(groupId);

                // 8) 권한 플래그 설정
                boolean isLeader = group.getLeader().getId().equals(userId);
                boolean isMember = true; // assertMember 통과했으므로 true
                // 멤버면 메모 작성 가능 (기획에 따라 다를 수 있음, 일단 true)
                boolean canCreateMemo = true;
                // 리더가 아니면 탈퇴 가능
                boolean canLeaveGroup = !isLeader;

                return GroupPageResponse.of(
                                group.getId(),
                                group.getTitle(),
                                group.getDescription(),
                                jobTags,
                                group.getMaxMembers(),
                                memberInfos.size(),
                                memberInfos.size() < group.getMaxMembers(),
                                isLeader,
                                isMember,
                                group.getCreatedAt(),
                                leaderInfo,
                                memberInfos,
                                memoPreviews,
                                memoPreviews.size(),
                                reportSummaries,
                                (int) totalReportCount,
                                canCreateMemo,
                                canLeaveGroup);
        }

        /**
         * 그룹 종료 (Soft Verify)
         * - 리더 권한 확인
         * - 그룹 Soft Delete
         */
        public void deleteGroup(Long groupId, Long userId) {
                // 1) 리더 권한 확인
                groupAuthorizationService.assertLeader(groupId, userId);

                // 2) 그룹 조회
                StudyGroup group = studyGroupRepository.findById(groupId)
                                .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 그룹입니다."));
                // 3) 소프트 삭제
                group.softDelete();
        }

        /**
         * 메인 페이지용 그룹 미리보기 (최신 6개)
         */
        @Transactional(readOnly = true)
        public List<GroupSummaryResponse> getGroupPreview() {
                Pageable pageable = PageRequest.of(0, 6);
                Page<StudyGroup> groups = studyGroupRepository.findFilteredGroups(null, null, null, null, pageable);
                return convertToGroupSummaryResponses(groups.getContent());
        }

        /**
         * 사용자가 참여한 그룹 목록 조회
         */
        @Transactional(readOnly = true)
        public List<GroupSummaryResponse> getUserGroups(Long userId) {
                // 1) 사용자가 멤버로 속한 그룹 조회 (가입일 최신순)
                List<GroupMember> members = groupMemberRepository.findByUserIdOrderByJoinedAtDesc(userId);

                if (members.isEmpty()) {
                        return List.of();
                }

                // 2) 그룹 정보 조회 (deleted가 아닌 것만)
                List<StudyGroup> groups = members.stream()
                                .map(GroupMember::getGroup)
                                .filter(g -> g.getDeletedAt() == null)
                                .toList();

                // 3) GroupSummaryResponse로 변환
                return convertToGroupSummaryResponses(groups);
        }

        /**
         * 로비용 그룹 목록 조회 (필터링 + 페이징)
         */
        @Transactional(readOnly = true)
        public Page<GroupSummaryResponse> getGroupList(String high, String mid, String low, Long jobId,
                        Pageable pageable) {
                Page<StudyGroup> groups = studyGroupRepository.findFilteredGroups(high, mid, low, jobId, pageable);
                List<GroupSummaryResponse> dtos = convertToGroupSummaryResponses(groups.getContent());
                return new PageImpl<>(dtos, pageable, groups.getTotalElements());
        }

        /**
         * StudyGroup 리스트를 GroupSummaryResponse 리스트로 변환 (N+1 방지)
         */
        private List<GroupSummaryResponse> convertToGroupSummaryResponses(List<StudyGroup> groups) {
                if (groups.isEmpty()) {
                        return List.of();
                }

                List<Long> groupIds = groups.stream().map(StudyGroup::getId).toList();

                // 1) 멤버 수 벌크 조회
                List<Object[]> memberCounts = groupMemberRepository.countByGroupIds(groupIds);
                Map<Long, Long> memberCountMap = memberCounts.stream()
                                .collect(Collectors.toMap(
                                                row -> (Long) row[0],
                                                row -> (Long) row[1]));

                // 2) 직무 태그 벌크 조회
                List<GroupJobMapping> mappings = groupJobMappingRepository.findAllByGroupIdsWithJob(groupIds);
                Map<Long, List<String>> jobTagsMap = mappings.stream()
                                .collect(Collectors.groupingBy(
                                                m -> m.getGroup().getId(),
                                                Collectors.mapping(m -> m.getJob().getJobName(), Collectors.toList())));

                return groups.stream()
                                .map(g -> {
                                        long currentCount = memberCountMap.getOrDefault(g.getId(), 0L);
                                        List<String> jobTags = jobTagsMap.getOrDefault(g.getId(), List.of());
                                        // 중복 제거 (정의서 정책)
                                        List<String> distinctJobTags = jobTags.stream().distinct().toList();

                                        return GroupSummaryResponse.of(
                                                        g.getId(),
                                                        g.getTitle(),
                                                        g.getDescription(),
                                                        g.getLeader().getNickname(),
                                                        (int) currentCount,
                                                        g.getMaxMembers(),
                                                        currentCount < g.getMaxMembers(),
                                                        distinctJobTags);
                                })
                                .toList();
        }

        private void validateCreateRequest(CreateGroupRequest request) {
                if (request == null)
                        throw new IllegalArgumentException("요청이 비었습니다.");

                if (request.getTitle() == null || request.getTitle().trim().isEmpty()) {
                        throw new IllegalArgumentException("그룹 제목은 필수입니다.");
                }

                List<Long> jobIds = request.getJobIds();
                if (jobIds == null || jobIds.isEmpty()) {
                        throw new IllegalArgumentException("직무는 최소 1개 이상 선택해야 합니다.");
                }

                Integer maxMembers = request.getMaxMembers();
                if (maxMembers == null || maxMembers < 1 || maxMembers > 4) {
                        throw new IllegalArgumentException("최대 인원은 1 이상 4 이하이어야 합니다.");
                }
        }

        /**
         * 그룹 AI 분석 보고서 목록 조회 (페이징)
         */
        @Transactional(readOnly = true)
        public Page<GroupPageResponse.ReportSummary> getGroupReports(Long groupId, Long userId, Pageable pageable) {
                // 1) 권한 체크
                groupAuthorizationService.assertMember(groupId, userId);

                // 2) 페이징 조회
                Page<Report> reportPage = reportRepository.findAllByGroupIdWithSession(groupId, pageable);

                // 3) DTO 변환
                List<GroupPageResponse.ReportSummary> dtos = reportPage.getContent().stream()
                                .map(r -> GroupPageResponse.ReportSummary.of(
                                                r.getId(),
                                                r.getSession().getTitle(),
                                                r.getSession().getStartTime(),
                                                r.getSession().getEndTime(),
                                                r.getCreatedAt()))
                                .toList();

                return new PageImpl<>(dtos, pageable, reportPage.getTotalElements());
        }

        /**
         * 그룹 탈퇴
         * - 리더는 탈퇴 불가 (그룹 삭제 필요)
         * - 일반 멤버는 탈퇴 처리 (GroupMember 삭제)
         */
        public void leaveGroup(Long groupId, Long userId) {
                // 1) 멤버 정보 조회
                GroupMember member = groupMemberRepository.findByGroup_IdAndUser_Id(groupId, userId)
                                .orElseThrow(() -> new IllegalArgumentException("그룹 멤버가 아닙니다."));

                // 2) 권한 체크 (리더 탈퇴 불가)
                if (member.getRole() == GroupRole.LEADER) {
                        throw new IllegalStateException("그룹장은 탈퇴할 수 없습니다. 그룹을 삭제하거나 리더를 위임해주세요.");
                }

                // 3) 탈퇴 처리 (삭제)
                groupMemberRepository.delete(member);
        }
}
