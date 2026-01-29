package com.ssafy.a405.backend.repository;

import com.ssafy.a405.backend.domain.entity.GroupMemo;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;

public interface GroupMemoRepository extends JpaRepository<GroupMemo, Long> {
    // 그룹의 메모 최근 N개 가져오기 (삭제되지 않은 그룹만)
    @Query("select m from GroupMemo m where m.group.id = :groupId and m.group.deletedAt is null")
    Page<GroupMemo> findByGroup_Id(Long groupId, Pageable pageable);

    // 메모 단건 조회 + 작성자 fetch (삭제되지 않은 그룹만)
    @Query("""
                select m
                from GroupMemo m
                join fetch m.author a
                where m.id = :memoId and m.group.deletedAt is null
            """)
    Optional<GroupMemo> findByIdWithAuthor(Long memoId);

    // 그룹 페이지에서 최근 N개 메모 미리보기 + 작성자 fetch (삭제되지 않은 그룹만)
    @Query("""
                select m
                from GroupMemo m
                join fetch m.author a
                where m.group.id = :groupId and m.group.deletedAt is null
                order by m.createdAt desc
            """)
    List<GroupMemo> findRecentByGroupIdWithAuthor(Long groupId, Pageable pageable);

}
