package com.aimsp.intelligence.domain.facing;

import com.aimsp.intelligence.ai.GeminiWorkCoordinator;
import com.aimsp.intelligence.ai.MeetingBriefGenerator;
import com.aimsp.intelligence.ai.MeetingNoteAnalyzer;
import com.aimsp.intelligence.domain.engagement.Engagement;
import com.aimsp.intelligence.domain.engagement.EngagementService;
import com.aimsp.intelligence.domain.radar.RadarSignal;
import com.aimsp.intelligence.domain.radar.RadarSignalRepository;
import com.aimsp.intelligence.dto.FdeDto;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Collections;
import java.util.List;
import java.util.Map;

@Slf4j
@Service
@RequiredArgsConstructor
public class CustomerFacingService {

    private final EngagementService engagementService;
    private final StakeholderRepository stakeholderRepository;
    private final MeetingRepository meetingRepository;
    private final MeetingActionItemRepository actionItemRepository;
    private final RadarSignalRepository radarSignalRepository;
    private final GeminiWorkCoordinator geminiWorkCoordinator;
    private final MeetingBriefGenerator meetingBriefGenerator;
    private final MeetingNoteAnalyzer meetingNoteAnalyzer;
    private final ObjectMapper objectMapper;

    // ── 이해관계자 ──────────────────────────────────────────────

    @Transactional(readOnly = true)
    public List<FdeDto.StakeholderResponse> listStakeholders(Long engagementId) {
        engagementService.findOrThrow(engagementId);
        return stakeholderRepository.findByEngagementIdOrderByCreatedAtAsc(engagementId)
                .stream()
                .map(FdeDto.StakeholderResponse::from)
                .toList();
    }

    @Transactional
    public FdeDto.StakeholderResponse createStakeholder(Long engagementId, FdeDto.StakeholderRequest req) {
        engagementService.findOrThrow(engagementId);
        Stakeholder s = new Stakeholder();
        s.setEngagementId(engagementId);
        applyStakeholder(s, req);
        return FdeDto.StakeholderResponse.from(stakeholderRepository.save(s));
    }

    @Transactional
    public FdeDto.StakeholderResponse updateStakeholder(Long engagementId, Long stakeholderId, FdeDto.StakeholderRequest req) {
        Stakeholder s = stakeholderRepository.findByIdAndEngagementId(stakeholderId, engagementId)
                .orElseThrow(() -> new IllegalArgumentException("이해관계자를 찾을 수 없습니다: id=" + stakeholderId));
        applyStakeholder(s, req);
        return FdeDto.StakeholderResponse.from(stakeholderRepository.save(s));
    }

    @Transactional
    public void deleteStakeholder(Long engagementId, Long stakeholderId) {
        Stakeholder s = stakeholderRepository.findByIdAndEngagementId(stakeholderId, engagementId)
                .orElseThrow(() -> new IllegalArgumentException("이해관계자를 찾을 수 없습니다: id=" + stakeholderId));
        stakeholderRepository.delete(s);
    }

    // ── 미팅 ───────────────────────────────────────────────────

    @Transactional(readOnly = true)
    public List<FdeDto.MeetingResponse> listMeetings(Long engagementId) {
        engagementService.findOrThrow(engagementId);
        return meetingRepository.findByEngagementIdOrderByMeetingDateDesc(engagementId)
                .stream()
                .map(this::toMeetingResponse)
                .toList();
    }

    @Transactional
    public FdeDto.MeetingResponse createMeeting(Long engagementId, FdeDto.MeetingRequest req) {
        engagementService.findOrThrow(engagementId);
        Meeting m = new Meeting();
        m.setEngagementId(engagementId);
        applyMeeting(m, req);
        return toMeetingResponse(meetingRepository.save(m));
    }

    @Transactional
    public FdeDto.MeetingResponse updateMeeting(Long engagementId, Long meetingId, FdeDto.MeetingRequest req) {
        Meeting m = meetingRepository.findByIdAndEngagementId(meetingId, engagementId)
                .orElseThrow(() -> new IllegalArgumentException("미팅을 찾을 수 없습니다: id=" + meetingId));
        applyMeeting(m, req);
        return toMeetingResponse(meetingRepository.save(m));
    }

    @Transactional
    public void deleteMeeting(Long engagementId, Long meetingId) {
        Meeting m = meetingRepository.findByIdAndEngagementId(meetingId, engagementId)
                .orElseThrow(() -> new IllegalArgumentException("미팅을 찾을 수 없습니다: id=" + meetingId));
        meetingRepository.delete(m);
    }

    public FdeDto.MeetingResponse generateMeetingBrief(Long engagementId, Long meetingId) {
        Engagement engagement = engagementService.findOrThrow(engagementId);
        Meeting meeting = meetingRepository.findByIdAndEngagementId(meetingId, engagementId)
                .orElseThrow(() -> new IllegalArgumentException("미팅을 찾을 수 없습니다: id=" + meetingId));
        List<Stakeholder> stakeholders = stakeholderRepository.findByEngagementIdOrderByCreatedAtAsc(engagementId);
        List<RadarSignal> radarSignals = radarSignalRepository
                .findTop12ByStatusNotOrderByOccurredAtDescCapturedAtDesc("SOURCE_UNAVAILABLE");

        String briefJson = geminiWorkCoordinator.executeExclusive(
                "미팅 준비 브리프 생성",
                () -> meetingBriefGenerator.generateBriefJson(engagement, stakeholders, meeting, radarSignals)
        );

        meeting.setPrepBriefJson(briefJson);
        return toMeetingResponse(meetingRepository.save(meeting));
    }

    public FdeDto.MeetingResponse analyzeMeetingNotes(Long engagementId, Long meetingId, String overrideRawNotes) {
        Engagement engagement = engagementService.findOrThrow(engagementId);
        Meeting meeting = meetingRepository.findByIdAndEngagementId(meetingId, engagementId)
                .orElseThrow(() -> new IllegalArgumentException("미팅을 찾을 수 없습니다: id=" + meetingId));

        if (overrideRawNotes != null && !overrideRawNotes.isBlank()) {
            meeting.setRawNotes(overrideRawNotes);
        }
        if (meeting.getRawNotes() == null || meeting.getRawNotes().isBlank()) {
            throw new IllegalArgumentException("분석할 미팅 메모를 먼저 입력해 주세요.");
        }

        List<Stakeholder> stakeholders = stakeholderRepository.findByEngagementIdOrderByCreatedAtAsc(engagementId);

        MeetingNoteAnalyzer.AnalysisResult result = geminiWorkCoordinator.executeExclusive(
                "미팅 메모 AI 구조화",
                () -> meetingNoteAnalyzer.analyze(engagement, stakeholders, meeting)
        );

        meeting.setAiSummary(result.summary());
        meeting.setDecisionsJson(writeJson(result.decisions()));
        meeting.setPainPointsJson(writeJson(result.painPoints()));
        meeting.setRequirementCandidatesJson(writeJson(result.requirementCandidates()));
        meeting.setAnalyzedAt(LocalDateTime.now());
        Meeting saved = meetingRepository.save(meeting);

        // 추출된 액션 아이템 자동 등록 (재분석 시 동일 미팅·동일 제목 중복 방지)
        for (MeetingNoteAnalyzer.ExtractedAction extracted : result.actionItems()) {
            if (actionItemRepository.existsByEngagementIdAndMeetingIdAndTitle(
                    engagementId, saved.getId(), extracted.title())) {
                continue;
            }
            MeetingActionItem action = new MeetingActionItem();
            action.setEngagementId(engagementId);
            action.setMeetingId(saved.getId());
            action.setTitle(extracted.title());
            action.setOwnerType(extracted.ownerType());
            action.setOwnerName(extracted.ownerName());
            action.setPriority(extracted.priority());
            action.setStatus("OPEN");
            action.setDueDate(parseDateSafely(extracted.dueDate()));
            actionItemRepository.save(action);
        }

        return toMeetingResponse(saved);
    }

    // ── 액션 아이템 ─────────────────────────────────────────────

    @Transactional(readOnly = true)
    public List<FdeDto.ActionItemResponse> listActionItems(Long engagementId) {
        Engagement engagement = engagementService.findOrThrow(engagementId);
        return actionItemRepository.findByEngagementIdOrderByDueDateAscCreatedAtDesc(engagementId)
                .stream()
                .map(a -> FdeDto.ActionItemResponse.from(a, engagement))
                .toList();
    }

    @Transactional
    public FdeDto.ActionItemResponse createActionItem(Long engagementId, FdeDto.ActionItemRequest req) {
        Engagement engagement = engagementService.findOrThrow(engagementId);
        MeetingActionItem item = new MeetingActionItem();
        item.setEngagementId(engagementId);
        applyActionItem(item, req);
        return FdeDto.ActionItemResponse.from(actionItemRepository.save(item), engagement);
    }

    @Transactional
    public FdeDto.ActionItemResponse updateActionItem(Long engagementId, Long actionId, FdeDto.ActionItemRequest req) {
        Engagement engagement = engagementService.findOrThrow(engagementId);
        MeetingActionItem item = actionItemRepository.findByIdAndEngagementId(actionId, engagementId)
                .orElseThrow(() -> new IllegalArgumentException("액션 아이템을 찾을 수 없습니다: id=" + actionId));
        applyActionItem(item, req);
        return FdeDto.ActionItemResponse.from(actionItemRepository.save(item), engagement);
    }

    @Transactional
    public void deleteActionItem(Long engagementId, Long actionId) {
        MeetingActionItem item = actionItemRepository.findByIdAndEngagementId(actionId, engagementId)
                .orElseThrow(() -> new IllegalArgumentException("액션 아이템을 찾을 수 없습니다: id=" + actionId));
        actionItemRepository.delete(item);
    }

    // ── 내부 헬퍼 ──────────────────────────────────────────────

    private void applyStakeholder(Stakeholder s, FdeDto.StakeholderRequest req) {
        s.setName(req.name().trim());
        s.setAliasName(req.aliasName() != null && !req.aliasName().isBlank() ? req.aliasName().trim() : null);
        s.setDepartment(req.department());
        s.setRoleTitle(req.roleTitle());
        s.setInfluenceLevel(normalizeOrDefault(req.influenceLevel(), "MEDIUM"));
        s.setStance(normalizeOrDefault(req.stance(), "NEUTRAL"));
        s.setKeyConcerns(req.keyConcerns());
    }

    private void applyMeeting(Meeting m, FdeDto.MeetingRequest req) {
        m.setTitle(req.title().trim());
        m.setMeetingDate(req.meetingDate());
        m.setMeetingType(normalizeOrDefault(req.meetingType(), "DISCOVERY"));
        m.setAttendees(req.attendees());
        if (req.rawNotes() != null) {
            m.setRawNotes(req.rawNotes());
        }
    }

    private void applyActionItem(MeetingActionItem item, FdeDto.ActionItemRequest req) {
        item.setMeetingId(req.meetingId());
        item.setTitle(req.title().trim());
        item.setOwnerType(normalizeOrDefault(req.ownerType(), "FDE"));
        item.setOwnerName(req.ownerName());
        item.setDueDate(req.dueDate());
        item.setPriority(normalizeOrDefault(req.priority(), "MEDIUM"));
        item.setStatus(normalizeOrDefault(req.status(), "OPEN"));
        item.setNotes(req.notes());
    }

    private FdeDto.MeetingResponse toMeetingResponse(Meeting m) {
        return new FdeDto.MeetingResponse(
                m.getId(),
                m.getEngagementId(),
                m.getTitle(),
                m.getMeetingDate(),
                m.getMeetingType(),
                m.getAttendees(),
                readJsonMap(m.getPrepBriefJson()),
                m.getRawNotes(),
                m.getAiSummary(),
                readJsonList(m.getDecisionsJson()),
                readJsonList(m.getPainPointsJson()),
                readJsonList(m.getRequirementCandidatesJson()),
                m.getAnalyzedAt(),
                m.getCreatedAt(),
                m.getUpdatedAt()
        );
    }

    private String writeJson(Object obj) {
        try {
            return objectMapper.writeValueAsString(obj);
        } catch (Exception e) {
            log.warn("JSON 직렬화 실패: {}", e.getMessage());
            return "[]";
        }
    }

    private List<String> readJsonList(String json) {
        if (json == null || json.isBlank()) return Collections.emptyList();
        try {
            return objectMapper.readValue(json, new TypeReference<>() {});
        } catch (Exception e) {
            return Collections.emptyList();
        }
    }

    private Map<String, Object> readJsonMap(String json) {
        if (json == null || json.isBlank()) return null;
        try {
            return objectMapper.readValue(json, new TypeReference<>() {});
        } catch (Exception e) {
            return null;
        }
    }

    private LocalDate parseDateSafely(String dateStr) {
        if (dateStr == null || dateStr.isBlank()) return null;
        try {
            return LocalDate.parse(dateStr.trim());
        } catch (Exception e) {
            return null;
        }
    }

    private String normalizeOrDefault(String value, String fallback) {
        return (value == null || value.isBlank()) ? fallback : value.trim().toUpperCase();
    }
}
