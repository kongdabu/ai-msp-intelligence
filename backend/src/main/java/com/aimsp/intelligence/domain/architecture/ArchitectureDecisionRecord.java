package com.aimsp.intelligence.domain.architecture;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

@Entity
@Table(name = "fde_arch_adr")
@Getter
@Setter
@NoArgsConstructor
public class ArchitectureDecisionRecord {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "engagement_id", nullable = false)
    private Long engagementId;

    @Column(name = "revision_id")
    private Long revisionId;

    @Column(name = "adr_code", nullable = false, length = 30)
    private String adrCode;

    @Column(nullable = false, length = 250)
    private String title;

    @Column(nullable = false, length = 30)
    private String status = "ACCEPTED";

    @Column(columnDefinition = "TEXT")
    private String context;

    @Column(name = "options_considered", columnDefinition = "TEXT")
    private String optionsConsidered;

    @Column(columnDefinition = "TEXT")
    private String decision;

    @Column(columnDefinition = "TEXT")
    private String consequences;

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
