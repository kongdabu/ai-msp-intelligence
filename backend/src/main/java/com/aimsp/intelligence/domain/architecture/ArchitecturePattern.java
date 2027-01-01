package com.aimsp.intelligence.domain.architecture;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

@Entity
@Table(name = "fde_arch_pattern")
@Getter
@Setter
@NoArgsConstructor
public class ArchitecturePattern {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 200)
    private String name;

    @Column(name = "stack_type", nullable = false, length = 40)
    private String stackType;

    @Column(nullable = false, length = 60)
    private String category;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String summary;

    @Column(name = "components_json", columnDefinition = "TEXT")
    private String componentsJson;

    @Column(name = "pros_cons", columnDefinition = "TEXT")
    private String prosCons;

    @Column(name = "mermaid_template", columnDefinition = "TEXT")
    private String mermaidTemplate;

    @Column(name = "suitable_industries", length = 200)
    private String suitableIndustries;

    @Column(name = "source_revision_id")
    private Long sourceRevisionId;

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
