package com.aimsp.intelligence.domain.engagement;

import com.aimsp.intelligence.domain.analysis.BusinessProcessRepository;
import com.aimsp.intelligence.domain.analysis.RequirementRepository;
import com.aimsp.intelligence.domain.analysis.UseCaseRepository;
import com.aimsp.intelligence.domain.architecture.ArchitectureDecisionRecordRepository;
import com.aimsp.intelligence.domain.architecture.ArchitectureQaLogRepository;
import com.aimsp.intelligence.domain.architecture.ArchitectureRevisionRepository;
import com.aimsp.intelligence.domain.facing.Meeting;
import com.aimsp.intelligence.domain.facing.MeetingActionItem;
import com.aimsp.intelligence.domain.facing.MeetingActionItemRepository;
import com.aimsp.intelligence.domain.facing.MeetingRepository;
import com.aimsp.intelligence.domain.facing.StakeholderRepository;
import com.aimsp.intelligence.dto.FdeDto;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class EngagementService {

    private final EngagementRepository engagementRepository;
    private final StakeholderRepository stakeholderRepository;
    private final MeetingRepository meetingRepository;
    private final MeetingActionItemRepository actionItemRepository;
    private final BusinessProcessRepository businessProcessRepository;
    private final UseCaseRepository useCaseRepository;
    private final RequirementRepository requirementRepository;
    private final ArchitectureDecisionRecordRepository adrRepository;
    private final ArchitectureQaLogRepository qaLogRepository;
    private final ArchitectureRevisionRepository archRevisionRepository;

    @Transactional(readOnly = true)
    public List<FdeDto.EngagementResponse> listEngagements(String status, String stage) {
        List<Engagement> all = (status != null && !status.isBlank())
                ? engagementRepository.findByStatusOrderByUpdatedAtDesc(status.trim().toUpperCase())
                : engagementRepository.findAllByOrderByUpdatedAtDesc();

        return all.stream()
                .filter(e -> stage == null || stage.isBlank() || stage.equalsIgnoreCase(e.getStage()))
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public FdeDto.EngagementResponse getEngagement(Long id) {
        return toResponse(findOrThrow(id));
    }

    @Transactional(readOnly = true)
    public Engagement findOrThrow(Long id) {
        return engagementRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("고객 과제를 찾을 수 없습니다: id=" + id));
    }

    @Transactional
    public FdeDto.EngagementResponse createEngagement(FdeDto.EngagementRequest request) {
        Engagement e = new Engagement();
        applyRequest(e, request);
        return toResponse(engagementRepository.save(e));
    }

    @Transactional
    public FdeDto.EngagementResponse updateEngagement(Long id, FdeDto.EngagementRequest request) {
        Engagement e = findOrThrow(id);
        applyRequest(e, request);
        return toResponse(engagementRepository.save(e));
    }

    @Transactional
    public void deleteEngagement(Long id) {
        Engagement e = findOrThrow(id);
        adrRepository.deleteByEngagementId(id);
        qaLogRepository.deleteByEngagementId(id);
        archRevisionRepository.deleteByEngagementId(id);
        requirementRepository.deleteByEngagementId(id);
        useCaseRepository.deleteByEngagementId(id);
        businessProcessRepository.deleteByEngagementId(id);
        actionItemRepository.deleteByEngagementId(id);
        meetingRepository.deleteByEngagementId(id);
        stakeholderRepository.deleteByEngagementId(id);
        engagementRepository.delete(e);
    }

    @Transactional(readOnly = true)
    public FdeDto.WorkbenchDashboardResponse getWorkbenchDashboard() {
        List<Engagement> engagements = engagementRepository.findAllByOrderByUpdatedAtDesc();
        Map<Long, Engagement> engagementMap = engagements.stream()
                .collect(Collectors.toMap(Engagement::getId, Function.identity()));

        long activeCount = engagements.stream()
                .filter(e -> "ACTIVE".equalsIgnoreCase(e.getStatus()))
                .count();

        Map<String, Long> stageDist = new LinkedHashMap<>();
        for (String stage : List.of("DISCOVERY", "ANALYSIS", "ARCHITECTURE", "POC", "ROLLOUT")) {
            long cnt = engagements.stream()
                    .filter(e -> "ACTIVE".equalsIgnoreCase(e.getStatus()) && stage.equalsIgnoreCase(e.getStage()))
                    .count();
            stageDist.put(stage, cnt);
        }

        List<FdeDto.EngagementResponse> recentEngagements = engagements.stream()
                .limit(6)
                .map(this::toResponse)
                .toList();

        LocalDateTime now = LocalDateTime.now();
        List<Meeting> upcoming = meetingRepository.findTop8ByMeetingDateAfterOrderByMeetingDateAsc(now.minusHours(2));
        List<Meeting> meetingsToShow = upcoming.isEmpty()
                ? meetingRepository.findTop8ByOrderByMeetingDateDesc()
                : upcoming;

        List<FdeDto.HomeMeetingItem> meetingItems = meetingsToShow.stream()
                .map(m -> {
                    Engagement eng = engagementMap.get(m.getEngagementId());
                    return new FdeDto.HomeMeetingItem(
                            m.getId(),
                            m.getEngagementId(),
                            eng != null ? eng.getTitle() : "알 수 없는 과제",
                            eng != null ? eng.getClientName() : "",
                            m.getTitle(),
                            m.getMeetingDate(),
                            m.getMeetingType(),
                            m.getAnalyzedAt() != null
                    );
                })
                .toList();

        List<MeetingActionItem> openActions = actionItemRepository.findTop15ByStatusNotOrderByDueDateAscCreatedAtDesc("DONE");
        List<FdeDto.ActionItemResponse> actionResponses = openActions.stream()
                .map(a -> FdeDto.ActionItemResponse.from(a, engagementMap.get(a.getEngagementId())))
                .toList();

        return new FdeDto.WorkbenchDashboardResponse(
                activeCount,
                engagements.size(),
                openActions.size(),
                upcoming.size(),
                stageDist,
                recentEngagements,
                meetingItems,
                actionResponses
        );
    }

    private FdeDto.EngagementResponse toResponse(Engagement e) {
        long sc = stakeholderRepository.countByEngagementId(e.getId());
        long mc = meetingRepository.countByEngagementId(e.getId());
        long ac = actionItemRepository.countByEngagementIdAndStatusNot(e.getId(), "DONE");
        return FdeDto.EngagementResponse.from(e, sc, mc, ac);
    }

    private void applyRequest(Engagement e, FdeDto.EngagementRequest req) {
        e.setClientName(req.clientName().trim());
        e.setClientAlias(req.clientAlias() != null && !req.clientAlias().isBlank() ? req.clientAlias().trim() : null);
        e.setIndustry(normalizeOrDefault(req.industry(), "FINANCE"));
        e.setTitle(req.title().trim());
        e.setObjective(req.objective());
        e.setStage(normalizeOrDefault(req.stage(), "DISCOVERY"));
        e.setStatus(normalizeOrDefault(req.status(), "ACTIVE"));
        e.setCloudPreference(normalizeOrDefault(req.cloudPreference(), "UNDECIDED"));
        e.setNetworkPolicy(normalizeOrDefault(req.networkPolicy(), "VPC_PRIVATE"));
        e.setAnonymizeForAi(req.anonymizeForAi() != null ? req.anonymizeForAi() : true);
        e.setTargetStartDate(req.targetStartDate());
        e.setTargetEndDate(req.targetEndDate());
        e.setNotes(req.notes());
    }

    private String normalizeOrDefault(String value, String fallback) {
        return (value == null || value.isBlank()) ? fallback : value.trim().toUpperCase();
    }
}
