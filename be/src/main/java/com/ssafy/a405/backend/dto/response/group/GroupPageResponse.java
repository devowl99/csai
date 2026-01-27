package com.ssafy.a405.backend.dto.response.group;

import lombok.AllArgsConstructor;
import lombok.Getter;

import java.time.LocalDateTime;
import java.util.List;

/**
 * 그룹 상세 페이지 전용 응답 DTO
 * - 그룹 기본 정보
 * - 멤버 목록
 * - 메모 최근 N개 (미리보기)
 */
@Getter
@AllArgsConstructor(staticName = "of")
public class GroupPageResponse {
    /* ======================
       그룹 기본 정보
       ====================== */
    private Long groupId;
    private String title;
    private String description;

    private List<String> jobTags;        // 세분류 기준 직무 태그 라벨
    private Integer maxMembers;
    private int currentMemberCount;

    private boolean recruiting;          // 모집 중 여부
    private boolean isLeader;             // 로그인 유저 기준
    private boolean isMember;             // 로그인 유저 기준

    private LocalDateTime createdAt;

    /* ======================
       그룹장 정보
       ====================== */
    private LeaderInfo leader;

    /* ======================
       멤버 목록
       ====================== */
    private List<MemberInfo> members;

    /* ======================
       메모 미리보기 (최근 N개)
       ====================== */
    private List<MemoPreview> recentMemos;
    private int recentMemoCount;          // 내려준 메모 개수 (ex. 5)

    /* ======================
       버튼/권한 제어
       ====================== */
    private boolean canCreateMemo;        // 멤버만 true
    private boolean canLeaveGroup;         // 리더 제외 멤버만 true

    /* ======================
       내부 DTO
       ====================== */

    @Getter
    @AllArgsConstructor(staticName = "of")
    public static class LeaderInfo {
        private Long userId;
        private String nickname;
    }

    @Getter
    @AllArgsConstructor(staticName = "of")
    public static class MemberInfo {
        private Long userId;
        private String nickname;
        private String role;              // LEADER / MEMBER
        private LocalDateTime joinedAt;
    }

    @Getter
    @AllArgsConstructor(staticName = "of")
    public static class MemoPreview {
        private Long memoId;
        private Long authorId;
        private String authorNickname;
        private String content;
        private LocalDateTime createdAt;
        private boolean editable;          // 로그인 유저가 작성자인지
    }
}
