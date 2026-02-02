package com.ssafy.a405.backend.service.group;

import com.ssafy.a405.backend.domain.entity.GroupMember;
import com.ssafy.a405.backend.domain.entity.GroupMemo;
import com.ssafy.a405.backend.domain.entity.Report;
import com.ssafy.a405.backend.domain.entity.StudyGroup;
import com.ssafy.a405.backend.dto.response.group.GroupPageResponse;
import com.ssafy.a405.backend.repository.GroupJobMappingRepository;
import com.ssafy.a405.backend.repository.GroupMemberRepository;
import com.ssafy.a405.backend.repository.GroupMemoRepository;
import com.ssafy.a405.backend.repository.ReportRepository;
import com.ssafy.a405.backend.repository.StudyGroupRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class GroupPageService {

        private static final int RECENT_MEMO_SIZE = 5;

        private final StudyGroupRepository studyGroupRepository;
        private final GroupMemberRepository groupMemberRepository;
        private final GroupMemoRepository groupMemoRepository;
        private final GroupJobMappingRepository groupJobMappingRepository;
        private final ReportRepository reportRepository;

        public GroupPageResponse getGroupPage(Long groupId, Long userId) {

                // 1) 권한: 멤버만 조회 가능
                boolean isMember = groupMemberRepository.existsByGroup_IdAndUser_Id(groupId, userId);
                if (!isMember) {
                        throw new IllegalStateException("그룹 멤버만 조회할 수 있습니다.");
                }

                // 2) 그룹 + 리더 조회
                StudyGroup group = studyGroupRepository.findActiveByIdWithLeader(groupId)
                                .orElseThrow(() -> new IllegalArgumentException("존재하지 않거나 종료된 그룹입니다."));

                boolean isLeader = group.getLeader() != null
                                && group.getLeader().getId() != null
                                && group.getLeader().getId().equals(userId);

                // 3) 멤버 목록
                List<GroupMember> members = groupMemberRepository
                                .findAllByGroupIdWithUserOrderByRoleAndJoinedAt(groupId);

                int currentMemberCount = members.size();

                // 4) 직무 태그
                List<String> jobTags = groupJobMappingRepository.findJobNamesByGroupId(groupId);

                // 5) 최근 메모 N개
                Pageable recentMemoPageable = PageRequest.of(
                                0,
                                RECENT_MEMO_SIZE,
                                Sort.by(Sort.Direction.DESC, "createdAt"));
                List<GroupMemo> recentMemos = groupMemoRepository
                                .findRecentByGroupIdWithAuthor(groupId, recentMemoPageable);

                // 6) 상태/버튼 계산
                boolean canCreateMemo = true;
                boolean canLeaveGroup = !isLeader;

                Integer maxMembers = group.getMaxMembers();
                boolean recruiting = group.getDeletedAt() == null
                                && maxMembers != null
                                && currentMemberCount < maxMembers;

                // 7) DTO 매핑
                GroupPageResponse.LeaderInfo leaderInfo = GroupPageResponse.LeaderInfo.of(
                                group.getLeader().getId(),
                                group.getLeader().getNickname());

                List<GroupPageResponse.MemberInfo> memberInfos = members.stream()
                                .map(gm -> GroupPageResponse.MemberInfo.of(
                                                gm.getUser().getId(),
                                                gm.getUser().getNickname(),
                                                gm.getRole().name(),
                                                gm.getJoinedAt()))
                                .toList();

                List<GroupPageResponse.MemoPreview> memoPreviews = recentMemos.stream()
                                .map(m -> GroupPageResponse.MemoPreview.of(
                                                m.getId(),
                                                m.getAuthor().getId(),
                                                m.getAuthor().getNickname(),
                                                m.getContent(),
                                                m.getCreatedAt(),
                                                m.getAuthor().getId().equals(userId)))
                                .toList();

                // 8) 최근 AI 분석 보고서 (최대 5개)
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

                return GroupPageResponse.of(
                                group.getId(),
                                group.getTitle(),
                                group.getDescription(),
                                jobTags,
                                group.getMaxMembers(),
                                currentMemberCount,
                                recruiting,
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
}