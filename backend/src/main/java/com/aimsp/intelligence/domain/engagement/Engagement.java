package com.aimsp.intelligence.domain.engagement;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "fde_engagement")
@Getter
@Setter
@NoArgsConstructor
public class Engagement {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "client_name", nullable = false, length = 150)
    private String clientName;

    @Column(name = "client_alias", length = 150)
    private String clientAlias;

    @Column(nullable = false, length = 80)
    private String industry = "FINANCE";

    @Column(nullable = false, length = 250)
    private String title;

    @Column(columnDefinition = "TEXT")
    private String objective;

    @Column(nullable = false, length = 40)
    private String stage = "DISCOVERY";

    @Column(nullable = false, length = 30)
    private String status = "ACTIVE";

    @Column(name = "cloud_preference", nullable = false, length = 60)
    private String cloudPreference = "UNDECIDED";

    @Column(name = "network_policy", nullable = false, length = 60)
    private String networkPolicy = "VPC_PRIVATE";

    @Column(name = "anonymize_for_ai", nullable = false)
    private boolean anonymizeForAi = true;

    @Column(name = "target_start_date")
    private LocalDate targetStartDate;

    @Column(name = "target_end_date")
    private LocalDate targetEndDate;

    @Column(columnDefinition = "TEXT")
    private String notes;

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
