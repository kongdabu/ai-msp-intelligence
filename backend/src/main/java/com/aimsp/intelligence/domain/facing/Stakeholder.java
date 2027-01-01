package com.aimsp.intelligence.domain.facing;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

@Entity
@Table(name = "fde_stakeholder")
@Getter
@Setter
@NoArgsConstructor
public class Stakeholder {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "engagement_id", nullable = false)
    private Long engagementId;

    @Column(nullable = false, length = 120)
    private String name;

    @Column(name = "alias_name", length = 120)
    private String aliasName;

    @Column(length = 120)
    private String department;

    @Column(name = "role_title", length = 120)
    private String roleTitle;

    @Column(name = "influence_level", nullable = false, length = 20)
    private String influenceLevel = "MEDIUM";

    @Column(nullable = false, length = 20)
    private String stance = "NEUTRAL";

    @Column(name = "key_concerns", columnDefinition = "TEXT")
    private String keyConcerns;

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
