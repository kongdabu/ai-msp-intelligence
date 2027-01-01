package com.aimsp.intelligence.domain.engagement;

import com.aimsp.intelligence.domain.analysis.BusinessProcess;
import com.aimsp.intelligence.domain.analysis.BusinessProcessRepository;
import com.aimsp.intelligence.domain.analysis.Requirement;
import com.aimsp.intelligence.domain.analysis.RequirementRepository;
import com.aimsp.intelligence.domain.analysis.UseCase;
import com.aimsp.intelligence.domain.analysis.UseCaseRepository;
import com.aimsp.intelligence.domain.architecture.*;
import com.aimsp.intelligence.domain.facing.Meeting;
import com.aimsp.intelligence.domain.facing.MeetingActionItem;
import com.aimsp.intelligence.domain.facing.MeetingActionItemRepository;
import com.aimsp.intelligence.domain.facing.MeetingRepository;
import com.aimsp.intelligence.domain.facing.Stakeholder;
import com.aimsp.intelligence.domain.facing.StakeholderRepository;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.Collections;
import java.util.List;
import java.util.Map;

/**
 * 고객 과제 전체(1단계 Facing · 2단계 업무분석 · 3단계 Agentic 아키텍처 상세설계 및 버전/Q&A 이력)를
 * 고객 제안·공유용 Markdown 종합 보고서로 조합한다.
 */
@Service
@RequiredArgsConstructor
public class EngagementExportService {

    private final EngagementService engagementService;
    private final StakeholderRepository stakeholderRepository;
    private final MeetingRepository meetingRepository;
    private final MeetingActionItemRepository actionItemRepository;
    private final BusinessProcessRepository processRepository;
    private final UseCaseRepository useCaseRepository;
    private final RequirementRepository requirementRepository;
    private final ArchitectureRevisionRepository revisionRepository;
    private final ArchitectureQaLogRepository qaLogRepository;
    private final ArchitectureDecisionRecordRepository adrRepository;
    private final ObjectMapper objectMapper;

    public record ExportResult(String filename, String markdown, Integer revisionVersionNo) {}

    @Transactional(readOnly = true)
    public ExportResult exportMarkdown(Long engagementId, Long revisionId) {
        Engagement eng = engagementService.findOrThrow(engagementId);
        List<Stakeholder> stakeholders = stakeholderRepository.findByEngagementIdOrderByCreatedAtAsc(engagementId);
        List<Meeting> meetings = meetingRepository.findByEngagementIdOrderByMeetingDateDesc(engagementId);
        List<MeetingActionItem> actions = actionItemRepository.findByEngagementIdOrderByDueDateAscCreatedAtDesc(engagementId);
        List<BusinessProcess> processes = processRepository.findByEngagementIdOrderByStepOrderAscCreatedAtAsc(engagementId);
        List<UseCase> useCases = useCaseRepository
                .findByEngagementIdOrderByBusinessValueScoreDescFeasibilityScoreDescCreatedAtDesc(engagementId);
        List<Requirement> requirements = requirementRepository.findByEngagementIdOrderByReqTypeAscReqCodeAsc(engagementId);
        List<ArchitectureDecisionRecord> adrs = adrRepository.findByEngagementIdOrderByCreatedAtDesc(engagementId);

        ArchitectureRevision targetRev = null;
        if (revisionId != null) {
            targetRev = revisionRepository.findByIdAndEngagementId(revisionId, engagementId)
                    .orElseThrow(() -> new IllegalArgumentException("아키텍처 버전을 찾을 수 없습니다: id=" + revisionId));
        } else {
            targetRev = revisionRepository.findTopByEngagementIdOrderByVersionNoDesc(engagementId).orElse(null);
        }

        StringBuilder md = new StringBuilder();
        md.append("# ").append(eng.getClientName()).append(" — ").append(eng.getTitle()).append("\n\n");
        md.append("> 생성일: ").append(LocalDate.now())
                .append(" | 산업: ").append(eng.getIndustry())
                .append(" | 단계: ").append(eng.getStage())
                .append(" | 인프라 선호: ").append(eng.getCloudPreference())
                .append(" | 망분리: ").append(eng.getNetworkPolicy()).append("\n\n");

        if (eng.getObjective() != null && !eng.getObjective().isBlank()) {
            md.append("## 0. 과제 목표 및 배경\n\n").append(eng.getObjective()).append("\n\n");
        }

        // 1단계: 고객 Facing
        md.append("## 1. 고객 Facing 현황\n\n");
        if (!stakeholders.isEmpty()) {
            md.append("### 1.1 이해관계자 맵\n\n");
            md.append("| 이름 | 부서/역할 | 영향도 | 태도 | 주요 관심사 |\n|---|---|---|---|---|\n");
            for (Stakeholder s : stakeholders) {
                md.append(String.format("| %s | %s / %s | %s | %s | %s |\n",
                        safe(s.getName()), safe(s.getDepartment()), safe(s.getRoleTitle()),
                        safe(s.getInfluenceLevel()), safe(s.getStance()), safeLine(s.getKeyConcerns())));
            }
            md.append("\n");
        }

        if (!meetings.isEmpty()) {
            md.append("### 1.2 주요 미팅 요약\n\n");
            for (Meeting m : meetings) {
                md.append("- **").append(m.getTitle()).append("** (").append(m.getMeetingDate().toLocalDate()).append(")\n");
                if (m.getAiSummary() != null && !m.getAiSummary().isBlank()) {
                    md.append("  - 요약: ").append(safeLine(m.getAiSummary())).append("\n");
                }
            }
            md.append("\n");
        }

        // 2단계: 업무 분석
        md.append("## 2. 업무 분석\n\n");
        if (!processes.isEmpty()) {
            md.append("### 2.1 As-Is 업무 프로세스\n\n");
            md.append("| 순서 | 단계명 | 담당 | 사용 시스템 | 소요시간 | Pain Point |\n|---|---|---|---|---|---|\n");
            for (BusinessProcess p : processes) {
                md.append(String.format("| %d | %s | %s | %s | %s | %s |\n",
                        p.getStepOrder(), safe(p.getName()), safe(p.getOwnerRole()),
                        safe(p.getCurrentSystem()), safe(p.getAvgDuration()), safeLine(p.getPainPoints())));
            }
            md.append("\n");
        }

        if (!useCases.isEmpty()) {
            md.append("### 2.2 AX 유스케이스 및 우선순위\n\n");
            md.append("| 유스케이스 | 유형 | 우선순위 | 가치/실현 | 설계포함 | 기대효과 |\n|---|---|---|---|---|---|\n");
            for (UseCase u : useCases) {
                md.append(String.format("| %s | %s | %s | %d / %d | %s | %s |\n",
                        safe(u.getTitle()), safe(u.getCategory()), safe(u.getPriorityTier()),
                        u.getBusinessValueScore(), u.getFeasibilityScore(),
                        u.isSelectedForArch() ? "포함" : "제외", safeLine(u.getExpectedEffect())));
            }
            md.append("\n");
        }

        if (!requirements.isEmpty()) {
            md.append("### 2.3 요구사항 정의서\n\n");
            md.append("| 코드 | 유형 | 우선순위 | 제목 | 수용 기준 | 출처 |\n|---|---|---|---|---|---|\n");
            for (Requirement r : requirements) {
                md.append(String.format("| %s | %s | %s | %s | %s | %s |\n",
                        safe(r.getReqCode()), safe(r.getReqType()), safe(r.getPriority()),
                        safe(r.getTitle()), safeLine(r.getAcceptanceCriteria()), safe(r.getSourceTrace())));
            }
            md.append("\n");
        }

        // 3단계: Agentic 아키텍처 상세설계 및 버전/이력
        if (targetRev != null) {
            md.append("## 3. 타깃 아키텍처 상세설계 (v").append(targetRev.getVersionNo()).append(" — ")
                    .append(targetRev.getTitle()).append(")\n\n");
            md.append("- **상태**: ").append(targetRev.getStatus())
                    .append(" | **추천 옵션**: ").append(safe(targetRev.getRecommendedOption()))
                    .append(" | **트리거**: ").append(targetRev.getTriggerType()).append("\n");
            if (targetRev.getChangeSummary() != null && !targetRev.getChangeSummary().isBlank()) {
                md.append("- **변경 요약**: ").append(targetRev.getChangeSummary()).append("\n");
            }
            if (targetRev.getUserPrompt() != null && !targetRev.getUserPrompt().isBlank()) {
                md.append("- **반영된 현황/질문**: ").append(safeLine(targetRev.getUserPrompt())).append("\n");
            }
            md.append("\n");

            if (targetRev.getExecutiveSummary() != null && !targetRev.getExecutiveSummary().isBlank()) {
                md.append("### 3.1 경영진 요약\n\n").append(targetRev.getExecutiveSummary()).append("\n\n");
            }

            List<Map<String, Object>> optionMatrix = parseListMap(targetRev.getOptionMatrixJson());
            if (!optionMatrix.isEmpty()) {
                md.append("### 3.2 아키텍처 옵션 비교 (OSS / Global CSP / GCP+OSS)\n\n");
                md.append("| 옵션 | 적합도 | 예상 월 비용 | 구축 기간 | 보안/망분리 | 벤더 락인 |\n|---|---|---|---|---|---|\n");
                for (Map<String, Object> opt : optionMatrix) {
                    md.append(String.format("| %s | %s | %s | %s | %s | %s |\n",
                            safe(String.valueOf(opt.getOrDefault("optionName", ""))),
                            safe(String.valueOf(opt.getOrDefault("fitScore", "-"))),
                            safe(String.valueOf(opt.getOrDefault("estimatedMonthlyCost", "-"))),
                            safe(String.valueOf(opt.getOrDefault("buildDuration", "-"))),
                            safe(String.valueOf(opt.getOrDefault("securityCompliance", "-"))),
                            safe(String.valueOf(opt.getOrDefault("vendorLockIn", "-")))));
                }
                md.append("\n");
            }

            if (targetRev.getDetailedDesignMd() != null && !targetRev.getDetailedDesignMd().isBlank()) {
                md.append("### 3.3 상세설계서 본문 (HLD + LLD)\n\n")
                        .append(targetRev.getDetailedDesignMd()).append("\n\n");
            }

            List<Map<String, String>> diagrams = parseStringMapList(targetRev.getMermaidDiagramsJson());
            if (!diagrams.isEmpty()) {
                md.append("### 3.4 아키텍처 다이어그램 (Mermaid)\n\n");
                for (Map<String, String> d : diagrams) {
                    md.append("#### ").append(d.getOrDefault("title", "다이어그램")).append("\n\n");
                    md.append("```mermaid\n").append(d.getOrDefault("code", "")).append("\n```\n\n");
                }
            }

            List<ArchitectureQaLog> qaLogs = qaLogRepository.findByRevisionIdOrderByCreatedAtDesc(targetRev.getId());
            if (!qaLogs.isEmpty()) {
                md.append("### 3.5 아키텍처 Q&A 검토 이력\n\n");
                for (ArchitectureQaLog qa : qaLogs) {
                    md.append("- **Q.** ").append(safeLine(qa.getQuestion())).append("\n");
                    md.append("  - **A.** ").append(safeLine(qa.getAnswer())).append("\n");
                }
                md.append("\n");
            }
        }

        if (!adrs.isEmpty()) {
            md.append("## 4. 아키텍처 의사결정 기록 (ADR)\n\n");
            for (ArchitectureDecisionRecord a : adrs) {
                md.append("### ").append(a.getAdrCode()).append(": ").append(a.getTitle()).append("\n");
                if (a.getContext() != null) md.append("- **배경**: ").append(safeLine(a.getContext())).append("\n");
                if (a.getDecision() != null) md.append("- **결정**: ").append(safeLine(a.getDecision())).append("\n");
                if (a.getConsequences() != null) md.append("- **영향**: ").append(safeLine(a.getConsequences())).append("\n");
                md.append("\n");
            }
        }

        if (!actions.isEmpty()) {
            md.append("## 5. 후속 액션 아이템\n\n");
            md.append("| 상태 | 우선순위 | 담당 | 기한 | 내용 |\n|---|---|---|---|---|\n");
            for (MeetingActionItem a : actions) {
                md.append(String.format("| %s | %s | %s (%s) | %s | %s |\n",
                        safe(a.getStatus()), safe(a.getPriority()), safe(a.getOwnerType()),
                        safe(a.getOwnerName()), a.getDueDate() != null ? a.getDueDate().toString() : "-",
                        safeLine(a.getTitle())));
            }
            md.append("\n");
        }

        String safeBase = (eng.getClientName() + "_" + eng.getTitle())
                .replaceAll("[^a-zA-Z0-9가-힣_-]", "_");
        String verSuffix = targetRev != null ? "_v" + targetRev.getVersionNo() : "";
        String filename = safeBase + verSuffix + "_" + LocalDate.now() + ".md";

        return new ExportResult(filename, md.toString(), targetRev != null ? targetRev.getVersionNo() : null);
    }

    private List<Map<String, Object>> parseListMap(String json) {
        if (json == null || json.isBlank()) return Collections.emptyList();
        try {
            return objectMapper.readValue(json, new TypeReference<>() {});
        } catch (Exception e) {
            return Collections.emptyList();
        }
    }

    private List<Map<String, String>> parseStringMapList(String json) {
        if (json == null || json.isBlank()) return Collections.emptyList();
        try {
            return objectMapper.readValue(json, new TypeReference<>() {});
        } catch (Exception e) {
            return Collections.emptyList();
        }
    }

    private String safe(String v) {
        return v == null || v.isBlank() ? "-" : v.replace("|", "\\|");
    }

    private String safeLine(String v) {
        return v == null || v.isBlank() ? "-" : v.replace("\r\n", " ").replace("\n", " ").replace("|", "\\|");
    }
}
