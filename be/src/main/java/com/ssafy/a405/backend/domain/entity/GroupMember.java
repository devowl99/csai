package com.ssafy.a405.backend.domain.entity;

import com.ssafy.a405.backend.domain.enums.GroupRole;
import jakarta.persistence.*;
import java.time.LocalDateTime;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@NoArgsConstructor
@AllArgsConstructor
@Builder
@Entity
@Table(name = "group_members")
public class GroupMember {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "member_id")
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "group_id")
    private StudyGroup group;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id")
    private User user;

    @Enumerated(EnumType.STRING)
    private GroupRole role;

    @Column(name = "joined_at")
    private LocalDateTime joinedAt;

    public static GroupMember create(StudyGroup group, User user, GroupRole role) {
        GroupMember gm = new GroupMember();
        gm.group = group;
        gm.user = user;
        gm.role = role;
        return gm;
    }

    @PrePersist
    protected void onJoin() {
        this.joinedAt = LocalDateTime.now();
    }
}
