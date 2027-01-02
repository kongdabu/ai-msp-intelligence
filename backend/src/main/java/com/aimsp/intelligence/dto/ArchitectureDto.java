package com.aimsp.intelligence.dto;

import com.aimsp.intelligence.domain.architecture.ArchitectureDecisionRecord;
import com.aimsp.intelligence.domain.architecture.ArchitecturePattern;
import com.aimsp.intelligence.domain.architecture.ArchitectureQaLog;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

/**
 * FDE Workbench 3단계(Agentic 아키텍처 상세설계 · 버전관리 · Q&A · ADR · 패턴/아카이브) DTO.
 */
public class ArchitectureDto {

    public record GenerateRevisionRequest(
            Long parentRevisionId,
            @Size(max = 60) String triggerType,       // INITIAL | CONTEXT_UPDATE | QUESTION | REFINEMENT | BRANCH
            @Size(max = 60) String focusOption,       // AUTO | OSS_OPTIMAL | AWS_NATIVE | AZURE_NATIVE | GCP_NATIVE | GCP_OSS_HYBRID
            @Size(max = 300) String title,
            @Size(max = 12000) String userPrompt,     // 현황 변경, 제약 조건, 합의된 Q&A 수정 지시서 원문
            Long sourceQaLogId,                       // 단건 Q&A 승격 호환용 ID
            @Size(max = 30) List<Long> sourceQaLogIds // 복수 Q&A 수정 합의 일괄 적용용 ID 목록
    ) {
        /** 기존 6-인자 호출(테스트·하위 호환)용 보조 생성자. */
        public GenerateRevisionRequest(
                Long parentRevisionId,
                String triggerType,
                String focusOption,
                String title,
                String userPrompt,
                Long sourceQaLogId
        ) {
            this(parentRevisionId, triggerType, focusOption, title, userPrompt, sourceQaLogId, null);
        }
    }

    public record UpdateRevisionStatusRequest(
            @NotBlank(message = "상태값은 필수입니다.") @Size(max = 60) String status,
            @Size(max = 300) String title
    ) {}

    public record QaRequest(
            @NotBlank(message = "질문 또는 현황 내용을 입력해 주세요.") @Size(max = 5000) String question,
            @Size(max = 150) String targetContext
    ) {
        /** 기존 1-인자 호출 호환용 보조 생성자. */
        public QaRequest(String question) {
            this(question, null);
        }
    }

    public record AdrRequest(
            Long revisionId,
            @NotBlank(message = "ADR 제목은 필수입니다.") @Size(max = 300) String title,
            @Size(max = 60) String status,
            @Size(max = 5000) String context,
            @Size(max = 5000) String optionsConsidered,
            @Size(max = 5000) String decision,
            @Size(max = 5000) String consequences
    ) {}

    public record PatternRequest(
            @NotBlank(message = "패턴명은 필수입니다.") @Size(max = 200) String name,
            @NotBlank(message = "스택 유형은 필수입니다.") @Size(max = 80) String stackType,
            @NotBlank(message = "카테고리는 필수입니다.") @Size(max = 80) String category,
            @NotBlank(message = "요약은 필수입니다.") @Size(max = 2000) String summary,
            @Size(max = 50) List<@Size(max = 120) String> components,
            @Size(max = 5000) String prosCons,
            @Size(max = 20000) String mermaidTemplate,
            @Size(max = 500) String suitableIndustries
    ) {}

    public record RevisionResponse(
            Long id,
            Long engagementId,
            String clientName,
            String engagementTitle,
            String industry,
            int versionNo,
            Long parentRevisionId,
            String title,
            String status,
            String triggerType,
            String userPrompt,
            String focusOption,
            String recommendedOption,
            String changeSummary,
            String executiveSummary,
            List<Map<String, Object>> optionMatrix,
            String detailedDesignMd,
            List<Map<String, String>> mermaidDiagrams,
            Map<String, Object> finops,
            Map<String, Object> criticReport,
            List<Map<String, Object>> complianceChecklist,
            List<Map<String, Object>> agentTrace,
            LocalDateTime createdAt,
            LocalDateTime updatedAt
    ) {}

    public record RevisionCompareResponse(
            RevisionResponse baseRevision,
            RevisionResponse targetRevision,
            boolean recommendedOptionChanged,
            List<String> addedLinesSummary,
            List<String> removedLinesSummary
    ) {}

    public record QaLogResponse(
            Long id,
            Long engagementId,
            Long revisionId,
            String question,
            String answer,
            String impactSummary,
            Long promotedToRevisionId,
            LocalDateTime createdAt
    ) {
        public static QaLogResponse from(ArchitectureQaLog q) {
            return new QaLogResponse(
                    q.getId(), q.getEngagementId(), q.getRevisionId(),
                    q.getQuestion(), q.getAnswer(), q.getImpactSummary(),
                    q.getPromotedToRevisionId(), q.getCreatedAt()
            );
        }
    }

    public record AdrResponse(
            Long id,
            Long engagementId,
            Long revisionId,
            String adrCode,
            String title,
            String status,
            String context,
            String optionsConsidered,
            String decision,
            String consequences,
            LocalDateTime createdAt,
            LocalDateTime updatedAt
    ) {
        public static AdrResponse from(ArchitectureDecisionRecord a) {
            return new AdrResponse(
                    a.getId(), a.getEngagementId(), a.getRevisionId(),
                    a.getAdrCode(), a.getTitle(), a.getStatus(),
                    a.getContext(), a.getOptionsConsidered(), a.getDecision(),
                    a.getConsequences(), a.getCreatedAt(), a.getUpdatedAt()
            );
        }
    }

    public record PatternResponse(
            Long id,
            String name,
            String stackType,
            String category,
            String summary,
            List<String> components,
            String prosCons,
            String mermaidTemplate,
            String suitableIndustries,
            Long sourceRevisionId,
            LocalDateTime createdAt,
            LocalDateTime updatedAt
    ) {
        public static PatternResponse from(ArchitecturePattern p, List<String> components) {
            return new PatternResponse(
                    p.getId(), p.getName(), p.getStackType(), p.getCategory(),
                    p.getSummary(), components, p.getProsCons(), p.getMermaidTemplate(),
                    p.getSuitableIndustries(), p.getSourceRevisionId(),
                    p.getCreatedAt(), p.getUpdatedAt()
            );
        }
    }

    public record DesignJobStatus(
            Long engagementId,
            String status,        // IDLE | RUNNING | CANCELLING | CANCELLED | COMPLETED | FAILED
            String currentStep,   // SYNTHESIZING_OPTIONS | AUTHORING_DETAILED_DESIGN | CRITIQUING | REFINING | SAVING | COMPLETED
            int progressPercent,
            Long resultRevisionId,
            String message,
            LocalDateTime startedAt,
            LocalDateTime completedAt
    ) {
        public static DesignJobStatus idle(Long engagementId) {
            return new DesignJobStatus(engagementId, "IDLE", "IDLE", 0, null, null, null, null);
        }
    }
}
