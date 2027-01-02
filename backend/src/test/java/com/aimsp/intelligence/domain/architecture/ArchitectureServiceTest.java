package com.aimsp.intelligence.domain.architecture;

import com.aimsp.intelligence.ai.ArchitectureAgentOrchestrator;
import com.aimsp.intelligence.ai.GeminiWorkCoordinator;
import com.aimsp.intelligence.domain.analysis.BusinessProcessRepository;
import com.aimsp.intelligence.domain.analysis.RequirementRepository;
import com.aimsp.intelligence.domain.analysis.UseCaseRepository;
import com.aimsp.intelligence.domain.engagement.Engagement;
import com.aimsp.intelligence.domain.engagement.EngagementRepository;
import com.aimsp.intelligence.domain.engagement.EngagementService;
import com.aimsp.intelligence.domain.facing.MeetingRepository;
import com.aimsp.intelligence.domain.facing.StakeholderRepository;
import com.aimsp.intelligence.dto.ArchitectureDto;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ArchitectureServiceTest {

    @Mock private EngagementService engagementService;
    @Mock private EngagementRepository engagementRepository;
    @Mock private StakeholderRepository stakeholderRepository;
    @Mock private MeetingRepository meetingRepository;
    @Mock private BusinessProcessRepository processRepository;
    @Mock private UseCaseRepository useCaseRepository;
    @Mock private RequirementRepository requirementRepository;
    @Mock private ArchitectureRevisionRepository revisionRepository;
    @Mock private ArchitectureQaLogRepository qaLogRepository;
    @Mock private ArchitectureDecisionRecordRepository adrRepository;
    @Mock private ArchitecturePatternRepository patternRepository;
    @Mock private ArchitectureAgentOrchestrator orchestrator;

    private ArchitectureService service;

    @BeforeEach
    void setUp() {
        service = new ArchitectureService(
                engagementService, engagementRepository, stakeholderRepository, meetingRepository,
                processRepository, useCaseRepository, requirementRepository,
                revisionRepository, qaLogRepository, adrRepository, patternRepository,
                new GeminiWorkCoordinator(), orchestrator, new ObjectMapper()
        );
    }

    @Test
    void 현황과_질문_입력으로_새_버전을_생성하면_기존_버전을_덮어쓰지_않고_다음_버전번호와_부모계보가_저장된다() {
        Engagement eng = new Engagement();
        eng.setId(1L);
        eng.setClientName("테스트은행");
        eng.setTitle("여신심사 AX");
        eng.setIndustry("FINANCE");

        ArchitectureRevision v1 = new ArchitectureRevision();
        v1.setId(100L);
        v1.setEngagementId(1L);
        v1.setVersionNo(1);
        v1.setTitle("v1.0 초기 제안");
        v1.setRecommendedOption("AWS_NATIVE");

        when(engagementService.findOrThrow(1L)).thenReturn(eng);
        when(stakeholderRepository.findByEngagementIdOrderByCreatedAtAsc(1L)).thenReturn(List.of());
        when(meetingRepository.findByEngagementIdOrderByMeetingDateDesc(1L)).thenReturn(List.of());
        when(processRepository.findByEngagementIdOrderByStepOrderAscCreatedAtAsc(1L)).thenReturn(List.of());
        when(useCaseRepository.findByEngagementIdOrderByBusinessValueScoreDescFeasibilityScoreDescCreatedAtDesc(1L))
                .thenReturn(List.of());
        when(requirementRepository.findByEngagementIdOrderByReqTypeAscReqCodeAsc(1L)).thenReturn(List.of());
        when(patternRepository.findAllByOrderByCreatedAtDesc()).thenReturn(List.of());
        when(revisionRepository.findTopByEngagementIdOrderByVersionNoDesc(1L)).thenReturn(Optional.of(v1));
        when(orchestrator.runAgenticDesign(any(), any(), any(), any(), any(), any(), any(), eq(v1), eq("GCP_OSS_HYBRID"), any(), any()))
                .thenReturn(new ArchitectureAgentOrchestrator.AgentDesignResult(
                        "GCP+OSS 하이브리드 전환안",
                        "GCP_OSS_HYBRID",
                        "AWS 네이티브에서 GCP+오픈소스 하이브리드로 전환하여 벤더 락인 완화",
                        "경영진 요약",
                        "[]",
                        "## 1. 설계 개요\nGCP + LangGraph 조합",
                        "[]", "{}", "{}", "[]", "[]",
                        List.of(new ArchitectureAgentOrchestrator.GeneratedAdr(
                                "GCP+OSS 스택 선정", "배경", "AWS vs GCP+OSS", "GCP+OSS 채택", "트레이드오프"
                        ))
                ));
        when(orchestrator.parseListMap(any())).thenReturn(List.of());
        when(revisionRepository.save(any(ArchitectureRevision.class))).thenAnswer(inv -> {
            ArchitectureRevision r = inv.getArgument(0);
            r.setId(101L);
            return r;
        });
        when(adrRepository.findByEngagementIdOrderByCreatedAtDesc(1L)).thenReturn(List.of());
        when(adrRepository.save(any(ArchitectureDecisionRecord.class))).thenAnswer(inv -> inv.getArgument(0));

        ArchitectureDto.RevisionResponse v2 = service.generateNewRevision(
                1L,
                new ArchitectureDto.GenerateRevisionRequest(
                        null, "QUESTION", "GCP_OSS_HYBRID", null,
                        "고객사가 AWS 락인을 우려해 GCP+오픈소스 조합으로 재설계 요청", null
                ),
                (s, p) -> {}
        );

        assertThat(v2.versionNo()).isEqualTo(2);
        assertThat(v2.parentRevisionId()).isEqualTo(100L);
        assertThat(v2.recommendedOption()).isEqualTo("GCP_OSS_HYBRID");
        assertThat(v2.changeSummary()).contains("GCP+오픈소스");
        verify(adrRepository).save(any(ArchitectureDecisionRecord.class));
    }

    @Test
    void 두_아키텍처_버전_비교_시_추천옵션_변경여부와_추가삭제_라인이_도출된다() {
        Engagement eng = new Engagement();
        eng.setId(1L);
        ArchitectureRevision v1 = new ArchitectureRevision();
        v1.setId(10L);
        v1.setEngagementId(1L);
        v1.setVersionNo(1);
        v1.setRecommendedOption("AWS_NATIVE");
        v1.setDetailedDesignMd("## 1. 개요\nAmazon Bedrock 기반 단일 구성입니다.");

        ArchitectureRevision v2 = new ArchitectureRevision();
        v2.setId(20L);
        v2.setEngagementId(1L);
        v2.setVersionNo(2);
        v2.setRecommendedOption("GCP_OSS_HYBRID");
        v2.setDetailedDesignMd("## 1. 개요\nGKE + Vertex AI Model Garden + LangGraph 조합입니다.");

        when(engagementService.findOrThrow(1L)).thenReturn(eng);
        when(revisionRepository.findByIdAndEngagementId(10L, 1L)).thenReturn(Optional.of(v1));
        when(revisionRepository.findByIdAndEngagementId(20L, 1L)).thenReturn(Optional.of(v2));
        when(orchestrator.parseListMap(any())).thenReturn(List.of());

        ArchitectureDto.RevisionCompareResponse cmp = service.compareRevisions(1L, 10L, 20L);

        assertThat(cmp.recommendedOptionChanged()).isTrue();
        assertThat(cmp.addedLinesSummary()).anyMatch(s -> s.contains("LangGraph"));
        assertThat(cmp.removedLinesSummary()).anyMatch(s -> s.contains("Bedrock"));
    }

    @Test
    void 복수_QA_합의사항으로_적용_요청하면_연결된_모든_QA가_새_버전에_반영으로_기록된다() {
        Engagement eng = new Engagement();
        eng.setId(1L);
        eng.setClientName("한빛은행");
        eng.setTitle("AI 여신 플랫폼");

        ArchitectureRevision v1 = new ArchitectureRevision();
        v1.setId(100L);
        v1.setEngagementId(1L);
        v1.setVersionNo(1);
        v1.setRecommendedOption("GCP_OSS_HYBRID");

        ArchitectureQaLog qa1 = new ArchitectureQaLog();
        qa1.setId(501L);
        qa1.setEngagementId(1L);
        qa1.setRevisionId(100L);
        qa1.setQuestion("[다이어그램 #1] WAF 노드 추가");
        qa1.setImpactSummary("WAF 컴포넌트 추가");
        qa1.setCreatedAt(java.time.LocalDateTime.of(2027, 1, 2, 10, 0));

        ArchitectureQaLog qa2 = new ArchitectureQaLog();
        qa2.setId(502L);
        qa2.setEngagementId(1L);
        qa2.setRevisionId(100L);
        qa2.setQuestion("[상세설계서] 벡터DB를 Qdrant로 변경");
        qa2.setImpactSummary("Qdrant HA 3노드 구성");
        qa2.setCreatedAt(java.time.LocalDateTime.of(2027, 1, 2, 10, 5));

        when(engagementService.findOrThrow(1L)).thenReturn(eng);
        when(stakeholderRepository.findByEngagementIdOrderByCreatedAtAsc(1L)).thenReturn(List.of());
        when(meetingRepository.findByEngagementIdOrderByMeetingDateDesc(1L)).thenReturn(List.of());
        when(processRepository.findByEngagementIdOrderByStepOrderAscCreatedAtAsc(1L)).thenReturn(List.of());
        when(useCaseRepository.findByEngagementIdOrderByBusinessValueScoreDescFeasibilityScoreDescCreatedAtDesc(1L))
                .thenReturn(List.of());
        when(requirementRepository.findByEngagementIdOrderByReqTypeAscReqCodeAsc(1L)).thenReturn(List.of());
        when(patternRepository.findAllByOrderByCreatedAtDesc()).thenReturn(List.of());
        when(revisionRepository.findByIdAndEngagementId(100L, 1L)).thenReturn(Optional.of(v1));
        when(revisionRepository.findTopByEngagementIdOrderByVersionNoDesc(1L)).thenReturn(Optional.of(v1));
        when(qaLogRepository.findByIdAndEngagementId(501L, 1L)).thenReturn(Optional.of(qa1));
        when(qaLogRepository.findByIdAndEngagementId(502L, 1L)).thenReturn(Optional.of(qa2));
        when(orchestrator.runAgenticDesign(any(), any(), any(), any(), any(), any(), any(), eq(v1), eq("GCP_OSS_HYBRID"),
                argThat(prompt -> prompt != null && prompt.contains("WAF 노드 추가") && prompt.contains("Qdrant")), any()))
                .thenReturn(new ArchitectureAgentOrchestrator.AgentDesignResult(
                        "WAF 및 Qdrant 반영 개정안", "GCP_OSS_HYBRID", "WAF·Qdrant 반영", "요약",
                        "[]", "## 1. 개정안", "[]", "{}", "{}", "[]", "[]", List.of()
                ));
        when(orchestrator.parseListMap(any())).thenReturn(List.of());
        when(revisionRepository.save(any(ArchitectureRevision.class))).thenAnswer(inv -> {
            ArchitectureRevision r = inv.getArgument(0);
            r.setId(200L);
            return r;
        });

        ArchitectureDto.RevisionResponse v2 = service.generateNewRevision(
                1L,
                new ArchitectureDto.GenerateRevisionRequest(
                        100L, "QUESTION", "GCP_OSS_HYBRID", null, null, null, List.of(501L, 502L)
                ),
                (s, p) -> {}
        );

        assertThat(v2.versionNo()).isEqualTo(2);
        assertThat(qa1.getPromotedToRevisionId()).isEqualTo(200L);
        assertThat(qa2.getPromotedToRevisionId()).isEqualTo(200L);
        verify(qaLogRepository).save(qa1);
        verify(qaLogRepository).save(qa2);
    }
}
