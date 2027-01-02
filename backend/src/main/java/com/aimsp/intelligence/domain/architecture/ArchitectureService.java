package com.aimsp.intelligence.domain.architecture;

import com.aimsp.intelligence.ai.ArchitectureAgentOrchestrator;
import com.aimsp.intelligence.ai.GeminiWorkCoordinator;
import com.aimsp.intelligence.domain.analysis.BusinessProcess;
import com.aimsp.intelligence.domain.analysis.BusinessProcessRepository;
import com.aimsp.intelligence.domain.analysis.Requirement;
import com.aimsp.intelligence.domain.analysis.RequirementRepository;
import com.aimsp.intelligence.domain.analysis.UseCase;
import com.aimsp.intelligence.domain.analysis.UseCaseRepository;
import com.aimsp.intelligence.domain.engagement.Engagement;
import com.aimsp.intelligence.domain.engagement.EngagementRepository;
import com.aimsp.intelligence.domain.engagement.EngagementService;
import com.aimsp.intelligence.domain.facing.Meeting;
import com.aimsp.intelligence.domain.facing.MeetingRepository;
import com.aimsp.intelligence.domain.facing.Stakeholder;
import com.aimsp.intelligence.domain.facing.StakeholderRepository;
import com.aimsp.intelligence.dto.ArchitectureDto;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.function.BiConsumer;
import java.util.function.Function;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class ArchitectureService {

    private final EngagementService engagementService;
    private final EngagementRepository engagementRepository;
    private final StakeholderRepository stakeholderRepository;
    private final MeetingRepository meetingRepository;
    private final BusinessProcessRepository processRepository;
    private final UseCaseRepository useCaseRepository;
    private final RequirementRepository requirementRepository;
    private final ArchitectureRevisionRepository revisionRepository;
    private final ArchitectureQaLogRepository qaLogRepository;
    private final ArchitectureDecisionRecordRepository adrRepository;
    private final ArchitecturePatternRepository patternRepository;
    private final GeminiWorkCoordinator geminiWorkCoordinator;
    private final ArchitectureAgentOrchestrator orchestrator;
    private final ObjectMapper objectMapper;

    // ── 불변 리비전 생성 (Agentic 멀티스텝) ────────────────────

    public ArchitectureDto.RevisionResponse generateNewRevision(
            Long engagementId,
            ArchitectureDto.GenerateRevisionRequest req,
            BiConsumer<String, Integer> progressCallback
    ) {
        Engagement engagement = engagementService.findOrThrow(engagementId);
        List<Stakeholder> stakeholders = stakeholderRepository.findByEngagementIdOrderByCreatedAtAsc(engagementId);
        List<Meeting> meetings = meetingRepository.findByEngagementIdOrderByMeetingDateDesc(engagementId);
        List<BusinessProcess> processes = processRepository.findByEngagementIdOrderByStepOrderAscCreatedAtAsc(engagementId);
        List<UseCase> useCases = useCaseRepository
                .findByEngagementIdOrderByBusinessValueScoreDescFeasibilityScoreDescCreatedAtDesc(engagementId);
        List<Requirement> requirements = requirementRepository.findByEngagementIdOrderByReqTypeAscReqCodeAsc(engagementId);
        List<ArchitecturePattern> patterns = patternRepository.findAllByOrderByCreatedAtDesc();

        ArchitectureRevision parentRevision = null;
        if (req.parentRevisionId() != null) {
            parentRevision = revisionRepository.findByIdAndEngagementId(req.parentRevisionId(), engagementId)
                    .orElseThrow(() -> new IllegalArgumentException("기준 부모 버전을 찾을 수 없습니다: id=" + req.parentRevisionId()));
        } else {
            parentRevision = revisionRepository.findTopByEngagementIdOrderByVersionNoDesc(engagementId).orElse(null);
        }

        final ArchitectureRevision finalParent = parentRevision;
        String focusOption = normalizeOrDefault(req.focusOption(), "AUTO");
        String triggerType = normalizeOrDefault(req.triggerType(), finalParent == null ? "INITIAL" : "CONTEXT_UPDATE");

        // 단건(sourceQaLogId) 및 복수(sourceQaLogIds) 수정 합의 Q&A ID를 통합 수집한다.
        Set<Long> sourceQaIds = collectSourceQaIds(req);
        List<ArchitectureQaLog> sourceQaLogs = sourceQaIds.stream()
                .map(id -> qaLogRepository.findByIdAndEngagementId(id, engagementId).orElse(null))
                .filter(Objects::nonNull)
                .sorted(Comparator.comparing(ArchitectureQaLog::getCreatedAt, Comparator.nullsLast(Comparator.naturalOrder())))
                .toList();

        String effectiveUserPrompt = resolveEffectiveUserPrompt(req.userPrompt(), finalParent, sourceQaLogs);

        ArchitectureAgentOrchestrator.AgentDesignResult result = geminiWorkCoordinator.executeExclusive(
                "Agentic 아키텍처 상세설계 (과제 #" + engagementId + ")",
                () -> orchestrator.runAgenticDesign(
                        engagement, stakeholders, meetings, processes, useCases, requirements,
                        patterns, finalParent, focusOption, effectiveUserPrompt, progressCallback
                )
        );

        int nextVersion = revisionRepository.findTopByEngagementIdOrderByVersionNoDesc(engagementId)
                .map(r -> r.getVersionNo() + 1)
                .orElse(1);

        ArchitectureRevision rev = new ArchitectureRevision();
        rev.setEngagementId(engagementId);
        rev.setVersionNo(nextVersion);
        rev.setParentRevisionId(finalParent != null ? finalParent.getId() : null);
        rev.setTitle(req.title() != null && !req.title().isBlank()
                ? req.title().trim()
                : String.format("v%d.0 %s", nextVersion, result.title()));
        rev.setStatus("DRAFT");
        rev.setTriggerType(triggerType);
        rev.setUserPrompt(effectiveUserPrompt);
        rev.setFocusOption(focusOption);
        rev.setRecommendedOption(result.recommendedOption());
        rev.setChangeSummary(result.changeSummary());
        rev.setExecutiveSummary(result.executiveSummary());
        rev.setOptionMatrixJson(result.optionMatrixJson());
        rev.setDetailedDesignMd(result.detailedDesignMd());
        rev.setMermaidDiagramsJson(result.mermaidDiagramsJson());
        rev.setFinopsJson(result.finopsJson());
        rev.setCriticReportJson(result.criticReportJson());
        rev.setComplianceJson(result.complianceJson());
        rev.setAgentTraceJson(result.agentTraceJson());

        ArchitectureRevision saved = revisionRepository.save(rev);

        // Q&A 적용 요청으로 생성된 경우 연결된 모든 Q&A 로그에 반영 버전을 일괄 기록한다.
        for (ArchitectureQaLog qa : sourceQaLogs) {
            qa.setPromotedToRevisionId(saved.getId());
            qaLogRepository.save(qa);
        }

        // 추출된 ADR 자동 저장
        for (ArchitectureAgentOrchestrator.GeneratedAdr genAdr : result.adrs()) {
            ArchitectureDecisionRecord adr = new ArchitectureDecisionRecord();
            adr.setEngagementId(engagementId);
            adr.setRevisionId(saved.getId());
            adr.setAdrCode(nextAdrCode(engagementId));
            adr.setTitle(genAdr.title());
            adr.setStatus("ACCEPTED");
            adr.setContext(genAdr.context());
            adr.setOptionsConsidered(genAdr.optionsConsidered());
            adr.setDecision(genAdr.decision());
            adr.setConsequences(genAdr.consequences());
            adrRepository.save(adr);
        }

        return toRevisionResponse(saved, engagement);
    }

    // ── 리비전 조회 / 상태 변경 / 비교(Diff) ───────────────────

    @Transactional(readOnly = true)
    public List<ArchitectureDto.RevisionResponse> listRevisions(Long engagementId) {
        Engagement engagement = engagementService.findOrThrow(engagementId);
        return revisionRepository.findByEngagementIdOrderByVersionNoDesc(engagementId)
                .stream()
                .map(r -> toRevisionResponse(r, engagement))
                .toList();
    }

    @Transactional(readOnly = true)
    public ArchitectureDto.RevisionResponse getRevision(Long engagementId, Long revisionId) {
        Engagement engagement = engagementService.findOrThrow(engagementId);
        ArchitectureRevision rev = revisionRepository.findByIdAndEngagementId(revisionId, engagementId)
                .orElseThrow(() -> new IllegalArgumentException("아키텍처 버전을 찾을 수 없습니다: id=" + revisionId));
        return toRevisionResponse(rev, engagement);
    }

    @Transactional
    public ArchitectureDto.RevisionResponse updateRevisionStatus(
            Long engagementId, Long revisionId, ArchitectureDto.UpdateRevisionStatusRequest req) {
        Engagement engagement = engagementService.findOrThrow(engagementId);
        ArchitectureRevision rev = revisionRepository.findByIdAndEngagementId(revisionId, engagementId)
                .orElseThrow(() -> new IllegalArgumentException("아키텍처 버전을 찾을 수 없습니다: id=" + revisionId));
        rev.setStatus(normalizeRevisionStatus(req.status()));
        if (req.title() != null && !req.title().isBlank()) {
            rev.setTitle(req.title().trim());
        }
        return toRevisionResponse(revisionRepository.save(rev), engagement);
    }

    @Transactional(readOnly = true)
    public ArchitectureDto.RevisionCompareResponse compareRevisions(Long engagementId, Long baseId, Long targetId) {
        Engagement engagement = engagementService.findOrThrow(engagementId);
        ArchitectureRevision base = revisionRepository.findByIdAndEngagementId(baseId, engagementId)
                .orElseThrow(() -> new IllegalArgumentException("비교 기준 버전을 찾을 수 없습니다: id=" + baseId));
        ArchitectureRevision target = revisionRepository.findByIdAndEngagementId(targetId, engagementId)
                .orElseThrow(() -> new IllegalArgumentException("비교 대상 버전을 찾을 수 없습니다: id=" + targetId));

        Set<String> baseLines = extractMeaningfulLines(base.getDetailedDesignMd());
        Set<String> targetLines = extractMeaningfulLines(target.getDetailedDesignMd());

        List<String> added = targetLines.stream()
                .filter(line -> !baseLines.contains(line))
                .limit(25)
                .toList();
        List<String> removed = baseLines.stream()
                .filter(line -> !targetLines.contains(line))
                .limit(25)
                .toList();

        boolean optionChanged = !Objects.equals(base.getRecommendedOption(), target.getRecommendedOption());
        return new ArchitectureDto.RevisionCompareResponse(
                toRevisionResponse(base, engagement),
                toRevisionResponse(target, engagement),
                optionChanged,
                added,
                removed
        );
    }

    // ── 버전 대상 Q&A 이력 ────────────────────────────────────

    @Transactional(readOnly = true)
    public List<ArchitectureDto.QaLogResponse> listQaLogs(Long engagementId, Long revisionId) {
        engagementService.findOrThrow(engagementId);
        List<ArchitectureQaLog> logs = (revisionId != null)
                ? qaLogRepository.findByRevisionIdOrderByCreatedAtDesc(revisionId)
                : qaLogRepository.findByEngagementIdOrderByCreatedAtDesc(engagementId);
        return logs.stream().map(ArchitectureDto.QaLogResponse::from).toList();
    }

    public ArchitectureDto.QaLogResponse askQuestion(Long engagementId, Long revisionId, ArchitectureDto.QaRequest req) {
        Engagement engagement = engagementService.findOrThrow(engagementId);
        ArchitectureRevision rev = revisionRepository.findByIdAndEngagementId(revisionId, engagementId)
                .orElseThrow(() -> new IllegalArgumentException("아키텍처 버전을 찾을 수 없습니다: id=" + revisionId));
        List<Stakeholder> stakeholders = stakeholderRepository.findByEngagementIdOrderByCreatedAtAsc(engagementId);

        // 같은 버전의 최근 Q&A 이력(최대 6턴)을 시간순으로 전달해 연속 수정 논의를 지원한다.
        List<ArchitectureQaLog> recentDesc = qaLogRepository.findByRevisionIdOrderByCreatedAtDesc(revisionId);
        List<ArchitectureQaLog> recentChronological = new ArrayList<>(
                recentDesc.subList(0, Math.min(6, recentDesc.size()))
        );
        Collections.reverse(recentChronological);

        String targetContext = req.targetContext() != null && !req.targetContext().isBlank()
                ? req.targetContext().trim()
                : null;

        ArchitectureAgentOrchestrator.QaResult qaResult = geminiWorkCoordinator.executeExclusive(
                "아키텍처 v" + rev.getVersionNo() + " 질의응답",
                () -> orchestrator.answerRevisionQuestion(
                        engagement, stakeholders, rev, recentChronological, targetContext, req.question()
                )
        );

        String storedQuestion = targetContext != null
                ? "[" + targetContext + "] " + req.question().trim()
                : req.question().trim();

        ArchitectureQaLog logEntity = new ArchitectureQaLog();
        logEntity.setEngagementId(engagementId);
        logEntity.setRevisionId(revisionId);
        logEntity.setQuestion(storedQuestion);
        logEntity.setAnswer(qaResult.answer());
        logEntity.setImpactSummary(qaResult.impactSummary());
        return ArchitectureDto.QaLogResponse.from(qaLogRepository.save(logEntity));
    }

    private Set<Long> collectSourceQaIds(ArchitectureDto.GenerateRevisionRequest req) {
        Set<Long> ids = new LinkedHashSet<>();
        if (req.sourceQaLogId() != null) {
            ids.add(req.sourceQaLogId());
        }
        if (req.sourceQaLogIds() != null) {
            for (Long id : req.sourceQaLogIds()) {
                if (id != null) ids.add(id);
            }
        }
        return ids;
    }

    private String resolveEffectiveUserPrompt(
            String rawUserPrompt,
            ArchitectureRevision parent,
            List<ArchitectureQaLog> sourceQaLogs
    ) {
        if (rawUserPrompt != null && !rawUserPrompt.isBlank()) {
            return rawUserPrompt.trim();
        }
        if (sourceQaLogs == null || sourceQaLogs.isEmpty()) {
            return rawUserPrompt;
        }
        StringBuilder sb = new StringBuilder();
        if (parent != null) {
            sb.append("[v").append(parent.getVersionNo()).append(" 설계 수정 Q&A 합의사항 적용 요청]\n");
        } else {
            sb.append("[설계 수정 Q&A 합의사항 적용 요청]\n");
        }
        int idx = 1;
        for (ArchitectureQaLog qa : sourceQaLogs) {
            sb.append(idx++).append(". 질문/요청: ").append(qa.getQuestion()).append("\n");
            if (qa.getImpactSummary() != null && !qa.getImpactSummary().isBlank()) {
                sb.append("   - 반영 핵심: ").append(qa.getImpactSummary()).append("\n");
            }
        }
        return sb.toString().trim();
    }

    // ── ADR 관리 ──────────────────────────────────────────────

    @Transactional(readOnly = true)
    public List<ArchitectureDto.AdrResponse> listAdrs(Long engagementId) {
        engagementService.findOrThrow(engagementId);
        return adrRepository.findByEngagementIdOrderByCreatedAtDesc(engagementId)
                .stream()
                .map(ArchitectureDto.AdrResponse::from)
                .toList();
    }

    @Transactional
    public ArchitectureDto.AdrResponse createAdr(Long engagementId, ArchitectureDto.AdrRequest req) {
        engagementService.findOrThrow(engagementId);
        ArchitectureDecisionRecord adr = new ArchitectureDecisionRecord();
        adr.setEngagementId(engagementId);
        adr.setRevisionId(req.revisionId());
        adr.setAdrCode(nextAdrCode(engagementId));
        adr.setTitle(req.title().trim());
        adr.setStatus(normalizeOrDefault(req.status(), "ACCEPTED"));
        adr.setContext(req.context());
        adr.setOptionsConsidered(req.optionsConsidered());
        adr.setDecision(req.decision());
        adr.setConsequences(req.consequences());
        return ArchitectureDto.AdrResponse.from(adrRepository.save(adr));
    }

    @Transactional
    public void deleteAdr(Long engagementId, Long adrId) {
        ArchitectureDecisionRecord adr = adrRepository.findByIdAndEngagementId(adrId, engagementId)
                .orElseThrow(() -> new IllegalArgumentException("ADR을 찾을 수 없습니다: id=" + adrId));
        adrRepository.delete(adr);
    }

    // ── 레퍼런스 패턴 & 과제 간 아카이브 검색 ───────────────────

    @Transactional(readOnly = true)
    public List<ArchitectureDto.PatternResponse> listPatterns(String stackType) {
        List<ArchitecturePattern> list = (stackType != null && !stackType.isBlank())
                ? patternRepository.findByStackTypeOrderByCreatedAtDesc(stackType.trim().toUpperCase())
                : patternRepository.findAllByOrderByCreatedAtDesc();
        return list.stream().map(this::toPatternResponse).toList();
    }

    @Transactional
    public ArchitectureDto.PatternResponse createPattern(ArchitectureDto.PatternRequest req) {
        ArchitecturePattern p = new ArchitecturePattern();
        p.setName(req.name().trim());
        p.setStackType(req.stackType().trim().toUpperCase());
        p.setCategory(req.category().trim().toUpperCase());
        p.setSummary(req.summary().trim());
        p.setComponentsJson(writeJsonSafe(req.components() != null ? req.components() : List.of()));
        p.setProsCons(req.prosCons());
        p.setMermaidTemplate(req.mermaidTemplate());
        p.setSuitableIndustries(req.suitableIndustries());
        return toPatternResponse(patternRepository.save(p));
    }

    @Transactional
    public void deletePattern(Long patternId) {
        patternRepository.deleteById(patternId);
    }

    @Transactional
    public ArchitectureDto.PatternResponse promoteRevisionToPattern(Long engagementId, Long revisionId) {
        Engagement engagement = engagementService.findOrThrow(engagementId);
        ArchitectureRevision rev = revisionRepository.findByIdAndEngagementId(revisionId, engagementId)
                .orElseThrow(() -> new IllegalArgumentException("아키텍처 버전을 찾을 수 없습니다: id=" + revisionId));

        List<Map<String, String>> diagrams = readMermaidList(rev.getMermaidDiagramsJson());
        String firstMermaid = diagrams.isEmpty() ? "" : diagrams.get(0).getOrDefault("code", "");

        ArchitecturePattern p = new ArchitecturePattern();
        p.setName(rev.getTitle() + " (참조 패턴)");
        p.setStackType(normalizeOrDefault(rev.getRecommendedOption(), "GCP_OSS_HYBRID"));
        p.setCategory("AGENTIC_WORKFLOW");
        p.setSummary(rev.getExecutiveSummary() != null && !rev.getExecutiveSummary().isBlank()
                ? rev.getExecutiveSummary()
                : rev.getTitle());
        p.setComponentsJson(extractCoreStackJson(rev.getOptionMatrixJson(), rev.getRecommendedOption()));
        p.setProsCons(rev.getChangeSummary());
        p.setMermaidTemplate(firstMermaid);
        p.setSuitableIndustries(engagement.getIndustry());
        p.setSourceRevisionId(rev.getId());
        return toPatternResponse(patternRepository.save(p));
    }

    @Transactional(readOnly = true)
    public List<ArchitectureDto.RevisionResponse> searchArchive(
            String keyword, String stackType, String industry, String status) {
        Map<Long, Engagement> engMap = engagementRepository.findAll().stream()
                .collect(Collectors.toMap(Engagement::getId, Function.identity()));
        String kw = keyword != null ? keyword.trim().toLowerCase() : "";

        return revisionRepository.findAllByOrderByCreatedAtDesc().stream()
                .filter(r -> stackType == null || stackType.isBlank()
                        || stackType.equalsIgnoreCase(r.getRecommendedOption()))
                .filter(r -> status == null || status.isBlank() || status.equalsIgnoreCase(r.getStatus()))
                .filter(r -> {
                    Engagement eng = engMap.get(r.getEngagementId());
                    if (industry != null && !industry.isBlank()) {
                        if (eng == null || !industry.equalsIgnoreCase(eng.getIndustry())) return false;
                    }
                    if (!kw.isBlank()) {
                        String haystack = String.join(" ",
                                safe(r.getTitle()), safe(r.getUserPrompt()), safe(r.getChangeSummary()),
                                safe(r.getExecutiveSummary()), safe(r.getDetailedDesignMd()),
                                eng != null ? safe(eng.getClientName()) + " " + safe(eng.getTitle()) : ""
                        ).toLowerCase();
                        return haystack.contains(kw);
                    }
                    return true;
                })
                .map(r -> toRevisionResponse(r, engMap.get(r.getEngagementId())))
                .toList();
    }

    // ── 내부 헬퍼 ──────────────────────────────────────────────

    private ArchitectureDto.RevisionResponse toRevisionResponse(ArchitectureRevision r, Engagement eng) {
        return new ArchitectureDto.RevisionResponse(
                r.getId(),
                r.getEngagementId(),
                eng != null ? eng.getClientName() : null,
                eng != null ? eng.getTitle() : null,
                eng != null ? eng.getIndustry() : null,
                r.getVersionNo(),
                r.getParentRevisionId(),
                r.getTitle(),
                r.getStatus(),
                r.getTriggerType(),
                r.getUserPrompt(),
                r.getFocusOption(),
                r.getRecommendedOption(),
                r.getChangeSummary(),
                r.getExecutiveSummary(),
                orchestrator.parseListMap(r.getOptionMatrixJson()),
                r.getDetailedDesignMd(),
                readMermaidList(r.getMermaidDiagramsJson()),
                readMap(r.getFinopsJson()),
                readMap(r.getCriticReportJson()),
                orchestrator.parseListMap(r.getComplianceJson()),
                orchestrator.parseListMap(r.getAgentTraceJson()),
                r.getCreatedAt(),
                r.getUpdatedAt()
        );
    }

    private ArchitectureDto.PatternResponse toPatternResponse(ArchitecturePattern p) {
        return ArchitectureDto.PatternResponse.from(p, readStringList(p.getComponentsJson()));
    }

    private String nextAdrCode(Long engagementId) {
        int maxSeq = adrRepository.findByEngagementIdOrderByCreatedAtDesc(engagementId).stream()
                .map(ArchitectureDecisionRecord::getAdrCode)
                .filter(c -> c != null && c.startsWith("ADR-"))
                .mapToInt(c -> {
                    try {
                        return Integer.parseInt(c.substring(4));
                    } catch (NumberFormatException e) {
                        return 0;
                    }
                })
                .max()
                .orElse(0);
        return String.format("ADR-%03d", maxSeq + 1);
    }

    private String extractCoreStackJson(String optionMatrixJson, String recommendedOption) {
        List<Map<String, Object>> options = orchestrator.parseListMap(optionMatrixJson);
        for (Map<String, Object> opt : options) {
            if (recommendedOption != null && recommendedOption.equalsIgnoreCase(String.valueOf(opt.get("optionCode")))) {
                Object stack = opt.get("coreStack");
                if (stack != null) return writeJsonSafe(stack);
            }
        }
        return "[]";
    }

    private Set<String> extractMeaningfulLines(String md) {
        if (md == null || md.isBlank()) return Collections.emptySet();
        return Arrays.stream(md.split("\\R"))
                .map(String::trim)
                .filter(line -> line.length() >= 8)
                .collect(Collectors.toCollection(LinkedHashSet::new));
    }

    private List<Map<String, String>> readMermaidList(String json) {
        if (json == null || json.isBlank()) return Collections.emptyList();
        try {
            return objectMapper.readValue(json, new TypeReference<>() {});
        } catch (Exception e) {
            return Collections.emptyList();
        }
    }

    private Map<String, Object> readMap(String json) {
        if (json == null || json.isBlank()) return Collections.emptyMap();
        try {
            return objectMapper.readValue(json, new TypeReference<>() {});
        } catch (Exception e) {
            return Collections.emptyMap();
        }
    }

    private List<String> readStringList(String json) {
        if (json == null || json.isBlank()) return Collections.emptyList();
        try {
            return objectMapper.readValue(json, new TypeReference<>() {});
        } catch (Exception e) {
            return Collections.emptyList();
        }
    }

    private String writeJsonSafe(Object obj) {
        try {
            return objectMapper.writeValueAsString(obj);
        } catch (Exception e) {
            return "[]";
        }
    }

    private String normalizeRevisionStatus(String raw) {
        if (raw == null) return "DRAFT";
        return switch (raw.trim().toUpperCase()) {
            case "DRAFT", "REVIEWED", "PROPOSED", "ARCHIVED" -> raw.trim().toUpperCase();
            default -> throw new IllegalArgumentException("지원하지 않는 리비전 상태입니다: " + raw);
        };
    }

    private String normalizeOrDefault(String val, String fallback) {
        return val == null || val.isBlank() ? fallback : val.trim().toUpperCase();
    }

    private String safe(String v) {
        return v == null ? "" : v;
    }
}
