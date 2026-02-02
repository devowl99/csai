package com.ssafy.a405.backend.repository;

import com.ssafy.a405.backend.domain.entity.GroupMember;
import com.ssafy.a405.backend.domain.enums.GroupRole;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface GroupMemberRepository extends JpaRepository<GroupMember, Long> {
        // 유저가 그룹 멤버인지 확인 (기존)
        boolean existsByGroup_IdAndUser_Id(Long groupId, Long userId);

        // 유저의 추가 정보(역할, 가입일 등) 확인
        Optional<GroupMember> findByGroup_IdAndUser_Id(Long groupId, Long userId);

        // 멤버 목록 조회(리더/구성원 표시용)
        @Query("""
                            select gm
                            from GroupMember gm
                            join fetch gm.user u
                            where gm.group.id = :groupId
                            order by
                              case when gm.role = 'LEADER' then 0 else 1 end,
                              gm.joinedAt asc
                        """)
        List<GroupMember> findAllByGroupIdWithUserOrderByRoleAndJoinedAt(Long groupId);

        // 현재 멤버 수(카운트)
        long countByGroupId(Long groupId);

        // 여러 그룹의 멤버 수를 한 번에 조회 (N+1 방지)
        @Query("select gm.group.id, count(gm) from GroupMember gm where gm.group.id in :groupIds group by gm.group.id")
        List<Object[]> countByGroupIds(@Param("groupIds") List<Long> groupIds);

    // 그룹 멤버가 리더인지 아닌지 조회
    boolean existsByGroupIdAndUserIdAndRole(
            Long groupId,
            Long userId,
            GroupRole role
    );

    // 유저 아이디로 유저의 그룹-멤버 매핑 정보를 가입최신순으로 정렬하여 조회
    List<GroupMember> findByUserIdOrderByJoinedAtDesc(Long userId);
}