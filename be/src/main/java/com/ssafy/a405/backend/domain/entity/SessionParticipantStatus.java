package com.ssafy.a405.backend.domain.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "session_participant_status")
public class SessionParticipantStatus {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "participant_status_id")
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "session_id")
    private Session session;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id")
    private User user;

    @Column(name = "is_mic_on")
    private Boolean micOn;

    @Column(name = "is_speaker_on")
    private Boolean speakerOn;

    @Column(name = "is_camera_on")
    private Boolean cameraOn;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;
}
