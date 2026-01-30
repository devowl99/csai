package com.ssafy.a405.backend.dto.response.group;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.AllArgsConstructor;
import lombok.Getter;
import java.time.Duration;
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
@Schema(description = "그룹 상세 페이지 응답 정보")
public class GroupPageResponse {
   /*
    * ======================
    * 그룹 기본 정보
    * ======================
    */
   @Schema(description = "그룹 ID", example = "1")
   private Long groupId;

   @Schema(description = "그룹 제목", example = "Spring Boot 스터디")
   private String title;

   @Schema(description = "그룹 상세 설명", example = "백엔드 개발 역량 강화를 위한 스터디 모임입니다.")
   private String description;

   @Schema(description = "직무 태그 목록", example = "[\"Spring Boot\", \"MySQL\"]")
   private List<String> jobTags; // 세분류 기준 직무 태그 라벨

   @Schema(description = "최대 인원", example = "5")
   private Integer maxMembers;

   @Schema(description = "현재 참여 인원", example = "3")
   private int currentMemberCount;

   @Schema(description = "모집 중 여부", example = "true")
   private boolean recruiting; // 모집 중 여부

   @Schema(description = "현재 사용자가 그룹장인지 여부", example = "true")
   private boolean isLeader; // 로그인 유저 기준

   @Schema(description = "현재 사용자가 멤버인지 여부", example = "true")
   private boolean isMember; // 로그인 유저 기준

   @Schema(description = "생성 일시")
   private LocalDateTime createdAt;

   /*
    * ======================
    * 그룹장 정보
    * ======================
    */
   @Schema(description = "그룹장 정보")
   private LeaderInfo leader;

   /*
    * ======================
    * 멤버 목록
    * ======================
    */
   @Schema(description = "멤버 목록")
   private List<MemberInfo> members;

   /*
    * ======================
    * 메모 미리보기 (최근 N개)
    * ======================
    */
   @Schema(description = "최근 메모 미리보기 목록")
   private List<MemoPreview> recentMemos;

   @Schema(description = "조회된 최근 메모 개수", example = "5")
   private int recentMemoCount; // 내려준 메모 개수 (ex. 5)

   /*
    * ======================
    * AI 분석 보고서 미리보기
    * ======================
    */
   @Schema(description = "최근 AI 분석 보고서 목록")
   private List<ReportSummary> recentReports;

   @Schema(description = "전체 보고서 개수", example = "3")
   private int recentReportCount;

   /*
    * ======================
    * 버튼/권한 제어
    * =====================
    */
   @Schema(description = "메모 작성 가능 여부", example = "true")
   private boolean canCreateMemo; // 멤버만 true

   @Schema(description = "그룹 탈퇴 가능 여부 (리더는 탈퇴 불가)", example = "false")
   private boolean canLeaveGroup; // 리더 제외 멤버만 true

   /*
    * ======================
    * 내부 DTO
    * ======================
    */

   @Getter
   @AllArgsConstructor(staticName = "of")
   @Schema(description = "그룹장 요약 정보")
   public static class LeaderInfo {
      @Schema(description = "사용자 ID", example = "10")
      private Long userId;

      @Schema(description = "사용자 닉네임", example = "leader_ssafy")
      private String nickname;
   }

   @Getter
   @AllArgsConstructor(staticName = "of")
   @Schema(description = "멤버 요약 정보")
   public static class MemberInfo {
      @Schema(description = "사용자 ID", example = "12")
      private Long userId;

      @Schema(description = "사용자 닉네임", example = "member_ssafy")
      private String nickname;

      @Schema(description = "그룹 내 역할", example = "MEMBER")
      private String role; // LEADER / MEMBER

      @Schema(description = "그룹 가입 일시")
      private LocalDateTime joinedAt;
   }

   @Getter
   @AllArgsConstructor(staticName = "of")
   @Schema(description = "메모 미리보기 정보")
   public static class MemoPreview {
      @Schema(description = "메모 ID", example = "1")
      private Long memoId;

      @Schema(description = "작성자 ID", example = "12")
      private Long authorId;

      @Schema(description = "작성자 닉네임", example = "member_ssafy")
      private String authorNickname;

      @Schema(description = "메모 내용 미리보기", example = "오늘 공부한 내용...")
      private String content;

      @Schema(description = "작성 일시")
      private LocalDateTime createdAt;

      @Schema(description = "로그인 유저의 메모 수정 가능 여부", example = "false")
      private boolean editable; // 로그인 유저가 작성자인지
   }

   @Getter
   @AllArgsConstructor(staticName = "of")
   @Schema(description = "AI 분석 보고서 요약 정보")
   public static class ReportSummary {
      @Schema(description = "보고서 ID", example = "1")
      private Long reportId;

      @Schema(description = "세션 제목", example = "Spring 기초 세션")
      private String title;

      @Schema(description = "스터디 일시")
      private LocalDateTime date;

      @Schema(description = "스터디 진행 시간(분)", example = "60")
      private long durationMinutes;

      public static ReportSummary of(Long reportId, String title, LocalDateTime startTime, LocalDateTime endTime,
            LocalDateTime createdAt) {
         long duration = 0;
         if (startTime != null && endTime != null) {
            duration = Duration.between(startTime, endTime).toMinutes();
         }
         return new ReportSummary(reportId, title, startTime != null ? startTime : createdAt, duration);
      }
   }
}
