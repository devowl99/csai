package com.ssafy.a405.backend.service.group;

import com.ssafy.a405.backend.domain.entity.*;
import com.ssafy.a405.backend.domain.enums.GroupRole;
import com.ssafy.a405.backend.dto.request.group.CreateGroupRequest;
import com.ssafy.a405.backend.dto.response.group.GroupPageResponse;
import com.ssafy.a405.backend.dto.response.group.GroupSummaryResponse;
import com.ssafy.a405.backend.repository.*;
import lombok.RequiredArgsConstructor;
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
public class GroupService {

        private final StudyGroupRepository studyGroupRepository;
        private final GroupMemberRepository groupMemberRepository;
        private final GroupJobMappingRepository groupJobMappingRepository;
        private final GroupMemoRepository groupMemoRepository;
        private final UserRepository userRepository;
        private final JobRepository jobRepository;
        private final ReportRepository reportRepository;
        private final GroupAuthorizationService groupAuthorizationService;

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
}
