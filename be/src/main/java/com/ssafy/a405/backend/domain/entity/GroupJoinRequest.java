package com.ssafy.a405.backend.domain.entity;

import com.ssafy.a405.backend.domain.enums.JoinStatus;
import jakarta.persistence.*;
import java.time.LocalDateTime;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@NoArgsConstructor
@Entity
@Table(name = "group_join_requests")
public class GroupJoinRequest {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "request_id")
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "requester_id")
    private User requester;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "decider_i1d")
    private User decider;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "group_id")
    private StudyGroup group;

    @Enumerated(EnumType.STRING)
    @Column(name = "join_status")
    private JoinStatus joinStatus;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    @Column(name = "decided_at")
    private LocalDateTime decidedAt;

    public static GroupJoinRequest create(StudyGroup group, User requester) {
        GroupJoinRequest request = new GroupJoinRequest();
        request.group = group;
        request.requester = requester;
        request.joinStatus = JoinStatus.PENDING;
        request.createdAt = LocalDateTime.now();
        return request;
    }

    public void approve(User decider) {
        this.decider = decider;
        this.joinStatus = JoinStatus.APPROVED;
        this.decidedAt = LocalDateTime.now();
    }

    public void reject(User decider) {
        this.decider = decider;
        this.joinStatus = JoinStatus.REJECTED;
        this.decidedAt = LocalDateTime.now();
    }
}
