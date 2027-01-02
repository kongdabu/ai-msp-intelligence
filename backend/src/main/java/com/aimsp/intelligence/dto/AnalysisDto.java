package com.aimsp.intelligence.dto;

import com.aimsp.intelligence.domain.analysis.BusinessProcess;
import com.aimsp.intelligence.domain.analysis.Requirement;
import com.aimsp.intelligence.domain.analysis.UseCase;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.LocalDateTime;

/**
 * FDE Workbench 2단계(업무 분석: As-Is 프로세스 · AX 유스케이스 · 요구사항) DTO.
 */
public class AnalysisDto {

    public record ProcessRequest(
            Integer stepOrder,
            @NotBlank(message = "업무 단계명은 필수입니다.") @Size(max = 300) String name,
            @Size(max = 120) String ownerRole,
            @Size(max = 300) String currentSystem,
            @Size(max = 100) String avgDuration,
            @Size(max = 5000) String painPoints,
            @Size(max = 3000) String dataSources,
            Long sourceMeetingId
    ) {}

    public record ProcessResponse(
            Long id,
            Long engagementId,
            int stepOrder,
            String name,
            String ownerRole,
            String currentSystem,
            String avgDuration,
            String painPoints,
            String dataSources,
            Long sourceMeetingId,
            LocalDateTime createdAt,
            LocalDateTime updatedAt
    ) {
        public static ProcessResponse from(BusinessProcess p) {
            return new ProcessResponse(
                    p.getId(), p.getEngagementId(), p.getStepOrder(), p.getName(),
                    p.getOwnerRole(), p.getCurrentSystem(), p.getAvgDuration(),
                    p.getPainPoints(), p.getDataSources(), p.getSourceMeetingId(),
                    p.getCreatedAt(), p.getUpdatedAt()
            );
        }
    }

    public record UseCaseRequest(
            @NotBlank(message = "유스케이스 제목은 필수입니다.") @Size(max = 300) String title,
            @Size(max = 80) String category,
            @Size(max = 5000) String description,
            @Size(max = 300) String targetProcess,
            @Size(max = 2000) String expectedEffect,
            Integer businessValueScore,
            Integer feasibilityScore,
            @Size(max = 40) String dataReadiness,
            @Size(max = 40) String regulatoryRisk,
            Boolean selectedForArch
    ) {}

    public record UseCaseResponse(
            Long id,
            Long engagementId,
            String title,
            String category,
            String description,
            String targetProcess,
            String expectedEffect,
            int businessValueScore,
            int feasibilityScore,
            String dataReadiness,
            String regulatoryRisk,
            String priorityTier,
            boolean selectedForArch,
            LocalDateTime createdAt,
            LocalDateTime updatedAt
    ) {
        public static UseCaseResponse from(UseCase u) {
            return new UseCaseResponse(
                    u.getId(), u.getEngagementId(), u.getTitle(), u.getCategory(),
                    u.getDescription(), u.getTargetProcess(), u.getExpectedEffect(),
                    u.getBusinessValueScore(), u.getFeasibilityScore(),
                    u.getDataReadiness(), u.getRegulatoryRisk(),
                    u.getPriorityTier(), u.isSelectedForArch(),
                    u.getCreatedAt(), u.getUpdatedAt()
            );
        }
    }

    public record RequirementRequest(
            Long useCaseId,
            @Size(max = 60) String reqCode,
            @Size(max = 60) String reqType,
            @NotBlank(message = "요구사항 제목은 필수입니다.") @Size(max = 300) String title,
            @Size(max = 5000) String description,
            @Size(max = 5000) String acceptanceCriteria,
            @Size(max = 40) String priority,
            @Size(max = 500) String sourceTrace
    ) {}

    public record RequirementResponse(
            Long id,
            Long engagementId,
            Long useCaseId,
            String reqCode,
            String reqType,
            String title,
            String description,
            String acceptanceCriteria,
            String priority,
            String sourceTrace,
            LocalDateTime createdAt,
            LocalDateTime updatedAt
    ) {
        public static RequirementResponse from(Requirement r) {
            return new RequirementResponse(
                    r.getId(), r.getEngagementId(), r.getUseCaseId(), r.getReqCode(),
                    r.getReqType(), r.getTitle(), r.getDescription(),
                    r.getAcceptanceCriteria(), r.getPriority(), r.getSourceTrace(),
                    r.getCreatedAt(), r.getUpdatedAt()
            );
        }
    }
}
