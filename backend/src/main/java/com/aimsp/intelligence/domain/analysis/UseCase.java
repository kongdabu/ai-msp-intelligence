package com.aimsp.intelligence.domain.analysis;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

@Entity
@Table(name = "fde_use_case")
@Getter
@Setter
@NoArgsConstructor
public class UseCase {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "engagement_id", nullable = false)
    private Long engagementId;

    @Column(nullable = false, length = 250)
    private String title;

    @Column(nullable = false, length = 50)
    private String category = "AGENT";

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(name = "target_process", length = 200)
    private String targetProcess;

    @Column(name = "expected_effect", columnDefinition = "TEXT")
    private String expectedEffect;

    @Column(name = "business_value_score", nullable = false)
    private int businessValueScore = 3;

    @Column(name = "feasibility_score", nullable = false)
    private int feasibilityScore = 3;

    @Column(name = "data_readiness", nullable = false, length = 20)
    private String dataReadiness = "MEDIUM";

    @Column(name = "regulatory_risk", nullable = false, length = 20)
    private String regulatoryRisk = "MEDIUM";

    @Column(name = "priority_tier", nullable = false, length = 30)
    private String priorityTier = "QUICK_WIN";

    @Column(name = "selected_for_arch", nullable = false)
    private boolean selectedForArch = true;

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

    /** 가치(1~5)와 실현가능성(1~5) 점수 기반으로 2x2 우선순위 분면을 산출한다. */
    public static String computePriorityTier(int valueScore, int feasibilityScore) {
        if (valueScore >= 4 && feasibilityScore >= 4) return "QUICK_WIN";
        if (valueScore >= 4) return "STRATEGIC";
        if (feasibilityScore >= 4) return "FILL_IN";
        return "DEFER";
    }
}
