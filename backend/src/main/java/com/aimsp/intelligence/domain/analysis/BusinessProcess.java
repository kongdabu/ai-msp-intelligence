package com.aimsp.intelligence.domain.analysis;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

@Entity
@Table(name = "fde_business_process")
@Getter
@Setter
@NoArgsConstructor
public class BusinessProcess {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "engagement_id", nullable = false)
    private Long engagementId;

    @Column(name = "step_order", nullable = false)
    private int stepOrder = 1;

    @Column(nullable = false, length = 200)
    private String name;

    @Column(name = "owner_role", length = 120)
    private String ownerRole;

    @Column(name = "current_system", length = 200)
    private String currentSystem;

    @Column(name = "avg_duration", length = 100)
    private String avgDuration;

    @Column(name = "pain_points", columnDefinition = "TEXT")
    private String painPoints;

    @Column(name = "data_sources", length = 300)
    private String dataSources;

    @Column(name = "source_meeting_id")
    private Long sourceMeetingId;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @PrePersist
    protected void onCreate() {
        LocalDateTime now = LocalDateTime.now();
        if (createdAt == null) createdAt = now;
        updatedAt = now;
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = LocalDateTime.now();
    }
}
