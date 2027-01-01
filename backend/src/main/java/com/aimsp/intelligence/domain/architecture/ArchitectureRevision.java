package com.aimsp.intelligence.domain.architecture;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

@Entity
@Table(name = "fde_arch_revision")
@Getter
@Setter
@NoArgsConstructor
public class ArchitectureRevision {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "engagement_id", nullable = false)
    private Long engagementId;

    @Column(name = "version_no", nullable = false)
    private int versionNo;

    @Column(name = "parent_revision_id")
    private Long parentRevisionId;

    @Column(nullable = false, length = 250)
    private String title;

    @Column(nullable = false, length = 30)
    private String status = "DRAFT";

    @Column(name = "trigger_type", nullable = false, length = 40)
    private String triggerType = "INITIAL";

    @Column(name = "user_prompt", columnDefinition = "TEXT")
    private String userPrompt;

    @Column(name = "focus_option", nullable = false, length = 40)
    private String focusOption = "AUTO";

    @Column(name = "recommended_option", length = 60)
    private String recommendedOption;

    @Column(name = "change_summary", columnDefinition = "TEXT")
    private String changeSummary;

    @Column(name = "executive_summary", columnDefinition = "TEXT")
    private String executiveSummary;

    @Column(name = "option_matrix_json", columnDefinition = "TEXT")
    private String optionMatrixJson;

    @Column(name = "detailed_design_md", columnDefinition = "TEXT")
    private String detailedDesignMd;

    @Column(name = "mermaid_diagrams_json", columnDefinition = "TEXT")
    private String mermaidDiagramsJson;

    @Column(name = "finops_json", columnDefinition = "TEXT")
    private String finopsJson;

    @Column(name = "critic_report_json", columnDefinition = "TEXT")
    private String criticReportJson;

    @Column(name = "compliance_json", columnDefinition = "TEXT")
    private String complianceJson;

    @Column(name = "agent_trace_json", columnDefinition = "TEXT")
    private String agentTraceJson;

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
