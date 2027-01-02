package com.aimsp.intelligence.dto;

import com.aimsp.intelligence.domain.engagement.Engagement;
import com.aimsp.intelligence.domain.facing.Meeting;
import com.aimsp.intelligence.domain.facing.MeetingActionItem;
import com.aimsp.intelligence.domain.facing.Stakeholder;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

/**
 * FDE Workbench 1단계(고객 과제 · 고객 Facing) 요청/응답 DTO 모음.
 */
public class FdeDto {

    public record EngagementRequest(
            @NotBlank(message = "고객사명은 필수입니다.") @Size(max = 200) String clientName,
            @Size(max = 100) String clientAlias,
            @Size(max = 80) String industry,
            @NotBlank(message = "과제명은 필수입니다.") @Size(max = 300) String title,
            @Size(max = 5000) String objective,
            @Size(max = 60) String stage,
            @Size(max = 60) String status,
            @Size(max = 80) String cloudPreference,
            @Size(max = 80) String networkPolicy,
            Boolean anonymizeForAi,
            LocalDate targetStartDate,
            LocalDate targetEndDate,
            @Size(max = 20000) String notes
    ) {}

    public record EngagementResponse(
            Long id,
            String clientName,
            String clientAlias,
            String industry,
            String title,
            String objective,
            String stage,
            String status,
            String cloudPreference,
            String networkPolicy,
            boolean anonymizeForAi,
            LocalDate targetStartDate,
            LocalDate targetEndDate,
            String notes,
            long stakeholderCount,
            long meetingCount,
            long openActionCount,
            LocalDateTime createdAt,
            LocalDateTime updatedAt
    ) {
        public static EngagementResponse from(Engagement e, long stakeholderCount, long meetingCount, long openActionCount) {
            return new EngagementResponse(
                    e.getId(),
                    e.getClientName(),
                    e.getClientAlias(),
                    e.getIndustry(),
                    e.getTitle(),
                    e.getObjective(),
                    e.getStage(),
                    e.getStatus(),
                    e.getCloudPreference(),
                    e.getNetworkPolicy(),
                    e.isAnonymizeForAi(),
                    e.getTargetStartDate(),
                    e.getTargetEndDate(),
                    e.getNotes(),
                    stakeholderCount,
                    meetingCount,
                    openActionCount,
                    e.getCreatedAt(),
                    e.getUpdatedAt()
            );
        }
    }

    public record StakeholderRequest(
            @NotBlank(message = "이름은 필수입니다.") @Size(max = 120) String name,
            @Size(max = 100) String aliasName,
            @Size(max = 120) String department,
            @Size(max = 120) String roleTitle,
            @Size(max = 40) String influenceLevel,
            @Size(max = 40) String stance,
            @Size(max = 4000) String keyConcerns
    ) {}

    public record StakeholderResponse(
            Long id,
            Long engagementId,
            String name,
            String aliasName,
            String department,
            String roleTitle,
            String influenceLevel,
            String stance,
            String keyConcerns,
            LocalDateTime createdAt,
            LocalDateTime updatedAt
    ) {
        public static StakeholderResponse from(Stakeholder s) {
            return new StakeholderResponse(
                    s.getId(), s.getEngagementId(), s.getName(), s.getAliasName(),
                    s.getDepartment(), s.getRoleTitle(), s.getInfluenceLevel(),
                    s.getStance(), s.getKeyConcerns(), s.getCreatedAt(), s.getUpdatedAt()
            );
        }
    }

    public record MeetingRequest(
            @NotBlank(message = "미팅 제목은 필수입니다.") @Size(max = 300) String title,
            @NotNull(message = "미팅 일시는 필수입니다.") LocalDateTime meetingDate,
            @Size(max = 60) String meetingType,
            @Size(max = 1000) String attendees,
            @Size(max = 50000) String rawNotes
    ) {}

    public record MeetingResponse(
            Long id,
            Long engagementId,
            String title,
            LocalDateTime meetingDate,
            String meetingType,
            String attendees,
            Map<String, Object> prepBrief,
            String rawNotes,
            String aiSummary,
            List<String> decisions,
            List<String> painPoints,
            List<String> requirementCandidates,
            LocalDateTime analyzedAt,
            LocalDateTime createdAt,
            LocalDateTime updatedAt
    ) {}

    public record ActionItemRequest(
            Long meetingId,
            @NotBlank(message = "액션 제목은 필수입니다.") @Size(max = 300) String title,
            @Size(max = 40) String ownerType,
            @Size(max = 120) String ownerName,
            LocalDate dueDate,
            @Size(max = 40) String priority,
            @Size(max = 40) String status,
            @Size(max = 5000) String notes
    ) {}

    public record ActionItemResponse(
            Long id,
            Long engagementId,
            String engagementTitle,
            String clientName,
            Long meetingId,
            String title,
            String ownerType,
            String ownerName,
            LocalDate dueDate,
            String priority,
            String status,
            String notes,
            LocalDateTime createdAt,
            LocalDateTime updatedAt
    ) {
        public static ActionItemResponse from(MeetingActionItem a, Engagement e) {
            return new ActionItemResponse(
                    a.getId(),
                    a.getEngagementId(),
                    e != null ? e.getTitle() : null,
                    e != null ? e.getClientName() : null,
                    a.getMeetingId(),
                    a.getTitle(),
                    a.getOwnerType(),
                    a.getOwnerName(),
                    a.getDueDate(),
                    a.getPriority(),
                    a.getStatus(),
                    a.getNotes(),
                    a.getCreatedAt(),
                    a.getUpdatedAt()
            );
        }
    }

    public record HomeMeetingItem(
            Long id,
            Long engagementId,
            String engagementTitle,
            String clientName,
            String title,
            LocalDateTime meetingDate,
            String meetingType,
            boolean analyzed
    ) {}

    public record WorkbenchDashboardResponse(
            long activeEngagementCount,
            long totalEngagementCount,
            long openActionCount,
            long upcomingMeetingCount,
            Map<String, Long> stageDistribution,
            List<EngagementResponse> recentEngagements,
            List<HomeMeetingItem> upcomingMeetings,
            List<ActionItemResponse> urgentActions
    ) {}
}
