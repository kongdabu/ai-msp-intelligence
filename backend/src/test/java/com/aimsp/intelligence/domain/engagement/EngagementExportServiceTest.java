package com.aimsp.intelligence.domain.engagement;

import com.aimsp.intelligence.domain.analysis.BusinessProcessRepository;
import com.aimsp.intelligence.domain.analysis.RequirementRepository;
import com.aimsp.intelligence.domain.analysis.UseCaseRepository;
import com.aimsp.intelligence.domain.architecture.*;
import com.aimsp.intelligence.domain.facing.MeetingActionItemRepository;
import com.aimsp.intelligence.domain.facing.MeetingRepository;
import com.aimsp.intelligence.domain.facing.StakeholderRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class EngagementExportServiceTest {

    @Mock private EngagementService engagementService;
    @Mock private StakeholderRepository stakeholderRepository;
    @Mock private MeetingRepository meetingRepository;
    @Mock private MeetingActionItemRepository actionItemRepository;
    @Mock private BusinessProcessRepository processRepository;
    @Mock private UseCaseRepository useCaseRepository;
    @Mock private RequirementRepository requirementRepository;
    @Mock private ArchitectureRevisionRepository revisionRepository;
    @Mock private ArchitectureQaLogRepository qaLogRepository;
    @Mock private ArchitectureDecisionRecordRepository adrRepository;

    private EngagementExportService service;

    @BeforeEach
    void setUp() {
        service = new EngagementExportService(
                engagementService, stakeholderRepository, meetingRepository, actionItemRepository,
                processRepository, useCaseRepository, requirementRepository,
                revisionRepository, qaLogRepository, adrRepository, new ObjectMapper()
        );
    }

    @Test
    void 고객_과제_종합_보고서를_마크다운으로_정상_조합한다() {
        Engagement eng = new Engagement();
        eng.setId(1L);
        eng.setClientName("미래은행");
        eng.setTitle("여신심사 AX 구축");
        eng.setIndustry("FINANCE");
        eng.setStage("ARCHITECTURE");
        eng.setCloudPreference("GCP_OSS");
        eng.setNetworkPolicy("VPC_PRIVATE");

        ArchitectureRevision rev = new ArchitectureRevision();
        rev.setId(10L);
        rev.setEngagementId(1L);
        rev.setVersionNo(2);
        rev.setTitle("GCP+OSS 최종 제안안");
        rev.setStatus("PROPOSED");
        rev.setTriggerType("QUESTION");
        rev.setRecommendedOption("GCP_OSS_HYBRID");
        rev.setDetailedDesignMd("## 1. 설계 개요\nGKE + LangGraph 상세설계");
        rev.setMermaidDiagramsJson("[{\"title\":\"시스템 구성도\",\"code\":\"flowchart TD\\n A-->B\"}]");

        when(engagementService.findOrThrow(1L)).thenReturn(eng);
        when(stakeholderRepository.findByEngagementIdOrderByCreatedAtAsc(1L)).thenReturn(List.of());
        when(meetingRepository.findByEngagementIdOrderByMeetingDateDesc(1L)).thenReturn(List.of());
        when(actionItemRepository.findByEngagementIdOrderByDueDateAscCreatedAtDesc(1L)).thenReturn(List.of());
        when(processRepository.findByEngagementIdOrderByStepOrderAscCreatedAtAsc(1L)).thenReturn(List.of());
        when(useCaseRepository.findByEngagementIdOrderByBusinessValueScoreDescFeasibilityScoreDescCreatedAtDesc(1L))
                .thenReturn(List.of());
        when(requirementRepository.findByEngagementIdOrderByReqTypeAscReqCodeAsc(1L)).thenReturn(List.of());
        when(adrRepository.findByEngagementIdOrderByCreatedAtDesc(1L)).thenReturn(List.of());
        when(revisionRepository.findTopByEngagementIdOrderByVersionNoDesc(1L)).thenReturn(Optional.of(rev));
        when(qaLogRepository.findByRevisionIdOrderByCreatedAtDesc(10L)).thenReturn(List.of());

        EngagementExportService.ExportResult result = service.exportMarkdown(1L, null);

        assertThat(result.revisionVersionNo()).isEqualTo(2);
        assertThat(result.filename()).contains("_v2_").endsWith(".md");
        assertThat(result.markdown())
                .contains("미래은행")
                .contains("GCP+OSS 최종 제안안")
                .contains("```mermaid");
    }
}
