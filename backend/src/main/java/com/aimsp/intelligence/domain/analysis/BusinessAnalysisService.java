package com.aimsp.intelligence.domain.analysis;

import com.aimsp.intelligence.ai.GeminiWorkCoordinator;
import com.aimsp.intelligence.ai.RequirementGenerator;
import com.aimsp.intelligence.ai.UseCaseGenerator;
import com.aimsp.intelligence.domain.engagement.Engagement;
import com.aimsp.intelligence.domain.engagement.EngagementService;
import com.aimsp.intelligence.domain.facing.Meeting;
import com.aimsp.intelligence.domain.facing.MeetingRepository;
import com.aimsp.intelligence.domain.facing.Stakeholder;
import com.aimsp.intelligence.domain.facing.StakeholderRepository;
import com.aimsp.intelligence.dto.AnalysisDto;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;

@Service
@RequiredArgsConstructor
public class BusinessAnalysisService {

    private final EngagementService engagementService;
    private final StakeholderRepository stakeholderRepository;
    private final MeetingRepository meetingRepository;
    private final BusinessProcessRepository processRepository;
    private final UseCaseRepository useCaseRepository;
    private final RequirementRepository requirementRepository;
    private final GeminiWorkCoordinator geminiWorkCoordinator;
    private final UseCaseGenerator useCaseGenerator;
    private final RequirementGenerator requirementGenerator;

    // ── As-Is 업무 프로세스 ─────────────────────────────────────

    @Transactional(readOnly = true)
    public List<AnalysisDto.ProcessResponse> listProcesses(Long engagementId) {
        engagementService.findOrThrow(engagementId);
        return processRepository.findByEngagementIdOrderByStepOrderAscCreatedAtAsc(engagementId)
                .stream()
                .map(AnalysisDto.ProcessResponse::from)
                .toList();
    }

    @Transactional
    public AnalysisDto.ProcessResponse createProcess(Long engagementId, AnalysisDto.ProcessRequest req) {
        engagementService.findOrThrow(engagementId);
        BusinessProcess p = new BusinessProcess();
        p.setEngagementId(engagementId);
        int nextOrder = req.stepOrder() != null
                ? req.stepOrder()
                : processRepository.findByEngagementIdOrderByStepOrderAscCreatedAtAsc(engagementId).size() + 1;
        applyProcess(p, req, nextOrder);
        return AnalysisDto.ProcessResponse.from(processRepository.save(p));
    }

    @Transactional
    public AnalysisDto.ProcessResponse updateProcess(Long engagementId, Long processId, AnalysisDto.ProcessRequest req) {
        BusinessProcess p = processRepository.findByIdAndEngagementId(processId, engagementId)
                .orElseThrow(() -> new IllegalArgumentException("업무 프로세스를 찾을 수 없습니다: id=" + processId));
        applyProcess(p, req, req.stepOrder() != null ? req.stepOrder() : p.getStepOrder());
        return AnalysisDto.ProcessResponse.from(processRepository.save(p));
    }

    @Transactional
    public void deleteProcess(Long engagementId, Long processId) {
        BusinessProcess p = processRepository.findByIdAndEngagementId(processId, engagementId)
                .orElseThrow(() -> new IllegalArgumentException("업무 프로세스를 찾을 수 없습니다: id=" + processId));
        processRepository.delete(p);
    }

    // ── AX 유스케이스 ──────────────────────────────────────────

    @Transactional(readOnly = true)
    public List<AnalysisDto.UseCaseResponse> listUseCases(Long engagementId) {
        engagementService.findOrThrow(engagementId);
        return useCaseRepository
                .findByEngagementIdOrderByBusinessValueScoreDescFeasibilityScoreDescCreatedAtDesc(engagementId)
                .stream()
                .map(AnalysisDto.UseCaseResponse::from)
                .toList();
    }

    @Transactional
    public AnalysisDto.UseCaseResponse createUseCase(Long engagementId, AnalysisDto.UseCaseRequest req) {
        engagementService.findOrThrow(engagementId);
        UseCase u = new UseCase();
        u.setEngagementId(engagementId);
        applyUseCase(u, req);
        return AnalysisDto.UseCaseResponse.from(useCaseRepository.save(u));
    }

    @Transactional
    public AnalysisDto.UseCaseResponse updateUseCase(Long engagementId, Long useCaseId, AnalysisDto.UseCaseRequest req) {
        UseCase u = useCaseRepository.findByIdAndEngagementId(useCaseId, engagementId)
                .orElseThrow(() -> new IllegalArgumentException("유스케이스를 찾을 수 없습니다: id=" + useCaseId));
        applyUseCase(u, req);
        return AnalysisDto.UseCaseResponse.from(useCaseRepository.save(u));
    }

    @Transactional
    public void deleteUseCase(Long engagementId, Long useCaseId) {
        UseCase u = useCaseRepository.findByIdAndEngagementId(useCaseId, engagementId)
                .orElseThrow(() -> new IllegalArgumentException("유스케이스를 찾을 수 없습니다: id=" + useCaseId));
        useCaseRepository.delete(u);
    }

    public List<AnalysisDto.UseCaseResponse> generateUseCases(Long engagementId) {
        Engagement engagement = engagementService.findOrThrow(engagementId);
        List<Stakeholder> stakeholders = stakeholderRepository.findByEngagementIdOrderByCreatedAtAsc(engagementId);
        List<BusinessProcess> processes = processRepository.findByEngagementIdOrderByStepOrderAscCreatedAtAsc(engagementId);
        List<Meeting> meetings = meetingRepository.findByEngagementIdOrderByMeetingDateDesc(engagementId);

        List<UseCaseGenerator.GeneratedUseCase> generated = geminiWorkCoordinator.executeExclusive(
                "AX 유스케이스 AI 발굴",
                () -> useCaseGenerator.generate(engagement, stakeholders, processes, meetings)
        );

        List<AnalysisDto.UseCaseResponse> savedList = new ArrayList<>();
        for (UseCaseGenerator.GeneratedUseCase g : generated) {
            if (useCaseRepository.existsByEngagementIdAndTitle(engagementId, g.title())) {
                continue;
            }
            UseCase u = new UseCase();
            u.setEngagementId(engagementId);
            u.setTitle(g.title());
            u.setCategory(g.category());
            u.setDescription(g.description());
            u.setTargetProcess(g.targetProcess());
            u.setExpectedEffect(g.expectedEffect());
            u.setBusinessValueScore(g.businessValueScore());
            u.setFeasibilityScore(g.feasibilityScore());
            u.setDataReadiness(g.dataReadiness());
            u.setRegulatoryRisk(g.regulatoryRisk());
            u.setPriorityTier(UseCase.computePriorityTier(g.businessValueScore(), g.feasibilityScore()));
            u.setSelectedForArch(!"DEFER".equals(u.getPriorityTier()));
            savedList.add(AnalysisDto.UseCaseResponse.from(useCaseRepository.save(u)));
        }
        return savedList;
    }

    // ── 요구사항 정의 ──────────────────────────────────────────

    @Transactional(readOnly = true)
    public List<AnalysisDto.RequirementResponse> listRequirements(Long engagementId) {
        engagementService.findOrThrow(engagementId);
        return requirementRepository.findByEngagementIdOrderByReqTypeAscReqCodeAsc(engagementId)
                .stream()
                .map(AnalysisDto.RequirementResponse::from)
                .toList();
    }

    @Transactional
    public AnalysisDto.RequirementResponse createRequirement(Long engagementId, AnalysisDto.RequirementRequest req) {
        engagementService.findOrThrow(engagementId);
        Requirement r = new Requirement();
        r.setEngagementId(engagementId);
        String reqType = normalizeOrDefault(req.reqType(), "FUNCTIONAL");
        String code = (req.reqCode() != null && !req.reqCode().isBlank())
                ? req.reqCode().trim().toUpperCase()
                : nextRequirementCode(engagementId, reqType);
        applyRequirement(r, req, reqType, code);
        return AnalysisDto.RequirementResponse.from(requirementRepository.save(r));
    }

    @Transactional
    public AnalysisDto.RequirementResponse updateRequirement(Long engagementId, Long reqId, AnalysisDto.RequirementRequest req) {
        Requirement r = requirementRepository.findByIdAndEngagementId(reqId, engagementId)
                .orElseThrow(() -> new IllegalArgumentException("요구사항을 찾을 수 없습니다: id=" + reqId));
        String reqType = normalizeOrDefault(req.reqType(), r.getReqType());
        String code = (req.reqCode() != null && !req.reqCode().isBlank()) ? req.reqCode().trim().toUpperCase() : r.getReqCode();
        applyRequirement(r, req, reqType, code);
        return AnalysisDto.RequirementResponse.from(requirementRepository.save(r));
    }

    @Transactional
    public void deleteRequirement(Long engagementId, Long reqId) {
        Requirement r = requirementRepository.findByIdAndEngagementId(reqId, engagementId)
                .orElseThrow(() -> new IllegalArgumentException("요구사항을 찾을 수 없습니다: id=" + reqId));
        requirementRepository.delete(r);
    }

    public List<AnalysisDto.RequirementResponse> generateRequirements(Long engagementId) {
        Engagement engagement = engagementService.findOrThrow(engagementId);
        List<Stakeholder> stakeholders = stakeholderRepository.findByEngagementIdOrderByCreatedAtAsc(engagementId);
        List<UseCase> useCases = useCaseRepository
                .findByEngagementIdOrderByBusinessValueScoreDescFeasibilityScoreDescCreatedAtDesc(engagementId);
        List<BusinessProcess> processes = processRepository.findByEngagementIdOrderByStepOrderAscCreatedAtAsc(engagementId);
        List<Meeting> meetings = meetingRepository.findByEngagementIdOrderByMeetingDateDesc(engagementId);

        List<RequirementGenerator.GeneratedRequirement> generated = geminiWorkCoordinator.executeExclusive(
                "요구사항 정의 초안 AI 생성",
                () -> requirementGenerator.generate(engagement, stakeholders, useCases, processes, meetings)
        );

        List<AnalysisDto.RequirementResponse> savedList = new ArrayList<>();
        for (RequirementGenerator.GeneratedRequirement g : generated) {
            if (requirementRepository.existsByEngagementIdAndTitle(engagementId, g.title())) {
                continue;
            }
            Requirement r = new Requirement();
            r.setEngagementId(engagementId);
            r.setReqType(g.reqType());
            r.setReqCode(nextRequirementCode(engagementId, g.reqType()));
            r.setTitle(g.title());
            r.setDescription(g.description());
            r.setAcceptanceCriteria(g.acceptanceCriteria());
            r.setPriority(g.priority());
            r.setSourceTrace(g.sourceTrace());
            savedList.add(AnalysisDto.RequirementResponse.from(requirementRepository.save(r)));
        }
        return savedList;
    }

    // ── 내부 헬퍼 ──────────────────────────────────────────────

    private void applyProcess(BusinessProcess p, AnalysisDto.ProcessRequest req, int stepOrder) {
        p.setStepOrder(Math.max(1, stepOrder));
        p.setName(req.name().trim());
        p.setOwnerRole(req.ownerRole());
        p.setCurrentSystem(req.currentSystem());
        p.setAvgDuration(req.avgDuration());
        p.setPainPoints(req.painPoints());
        p.setDataSources(req.dataSources());
        p.setSourceMeetingId(req.sourceMeetingId());
    }

    private void applyUseCase(UseCase u, AnalysisDto.UseCaseRequest req) {
        int value = clampScore(req.businessValueScore() != null ? req.businessValueScore() : u.getBusinessValueScore());
        int feasibility = clampScore(req.feasibilityScore() != null ? req.feasibilityScore() : u.getFeasibilityScore());
        u.setTitle(req.title().trim());
        u.setCategory(normalizeOrDefault(req.category(), "AGENT"));
        u.setDescription(req.description());
        u.setTargetProcess(req.targetProcess());
        u.setExpectedEffect(req.expectedEffect());
        u.setBusinessValueScore(value);
        u.setFeasibilityScore(feasibility);
        u.setDataReadiness(normalizeOrDefault(req.dataReadiness(), "MEDIUM"));
        u.setRegulatoryRisk(normalizeOrDefault(req.regulatoryRisk(), "MEDIUM"));
        u.setPriorityTier(UseCase.computePriorityTier(value, feasibility));
        u.setSelectedForArch(req.selectedForArch() != null ? req.selectedForArch() : u.isSelectedForArch());
    }

    private void applyRequirement(Requirement r, AnalysisDto.RequirementRequest req, String reqType, String code) {
        r.setUseCaseId(req.useCaseId());
        r.setReqType(reqType);
        r.setReqCode(code);
        r.setTitle(req.title().trim());
        r.setDescription(req.description());
        r.setAcceptanceCriteria(req.acceptanceCriteria());
        r.setPriority(normalizeOrDefault(req.priority(), "MUST"));
        r.setSourceTrace(req.sourceTrace());
    }

    private String nextRequirementCode(Long engagementId, String reqType) {
        String prefix = switch (reqType) {
            case "NON_FUNCTIONAL" -> "NFR";
            case "SECURITY" -> "SEC";
            case "INTEGRATION" -> "INT";
            case "DATA" -> "DAT";
            default -> "FR";
        };
        int maxSeq = requirementRepository.findByEngagementIdAndReqType(engagementId, reqType).stream()
                .map(Requirement::getReqCode)
                .filter(code -> code != null && code.startsWith(prefix + "-"))
                .mapToInt(code -> {
                    try {
                        return Integer.parseInt(code.substring(prefix.length() + 1));
                    } catch (NumberFormatException e) {
                        return 0;
                    }
                })
                .max()
                .orElse(0);
        return String.format("%s-%02d", prefix, maxSeq + 1);
    }

    private int clampScore(int s) {
        return Math.max(1, Math.min(5, s));
    }

    private String normalizeOrDefault(String value, String fallback) {
        return (value == null || value.isBlank()) ? fallback : value.trim().toUpperCase();
    }
}
