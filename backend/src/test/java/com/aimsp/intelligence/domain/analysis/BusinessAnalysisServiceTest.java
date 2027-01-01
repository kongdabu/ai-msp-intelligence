package com.aimsp.intelligence.domain.analysis;

import com.aimsp.intelligence.ai.GeminiWorkCoordinator;
import com.aimsp.intelligence.ai.RequirementGenerator;
import com.aimsp.intelligence.ai.UseCaseGenerator;
import com.aimsp.intelligence.domain.engagement.Engagement;
import com.aimsp.intelligence.domain.engagement.EngagementService;
import com.aimsp.intelligence.domain.facing.MeetingRepository;
import com.aimsp.intelligence.domain.facing.StakeholderRepository;
import com.aimsp.intelligence.dto.AnalysisDto;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class BusinessAnalysisServiceTest {

    @Mock private EngagementService engagementService;
    @Mock private StakeholderRepository stakeholderRepository;
    @Mock private MeetingRepository meetingRepository;
    @Mock private BusinessProcessRepository processRepository;
    @Mock private UseCaseRepository useCaseRepository;
    @Mock private RequirementRepository requirementRepository;
    @Mock private UseCaseGenerator useCaseGenerator;
    @Mock private RequirementGenerator requirementGenerator;

    private BusinessAnalysisService service;

    @BeforeEach
    void setUp() {
        service = new BusinessAnalysisService(
                engagementService,
                stakeholderRepository,
                meetingRepository,
                processRepository,
                useCaseRepository,
                requirementRepository,
                new GeminiWorkCoordinator(),
                useCaseGenerator,
                requirementGenerator
        );
    }

    @Test
    void 유스케이스_점수에_따라_2x2_우선순위_분면이_정확히_계산된다() {
        assertThat(UseCase.computePriorityTier(5, 4)).isEqualTo("QUICK_WIN");
        assertThat(UseCase.computePriorityTier(5, 2)).isEqualTo("STRATEGIC");
        assertThat(UseCase.computePriorityTier(2, 4)).isEqualTo("FILL_IN");
        assertThat(UseCase.computePriorityTier(2, 2)).isEqualTo("DEFER");
    }

    @Test
    void AI_유스케이스_도출_시_분면_산출과_중복_방지가_적용된다() {
        Engagement eng = new Engagement();
        eng.setId(1L);
        when(engagementService.findOrThrow(1L)).thenReturn(eng);
        when(stakeholderRepository.findByEngagementIdOrderByCreatedAtAsc(1L)).thenReturn(List.of());
        when(processRepository.findByEngagementIdOrderByStepOrderAscCreatedAtAsc(1L)).thenReturn(List.of());
        when(meetingRepository.findByEngagementIdOrderByMeetingDateDesc(1L)).thenReturn(List.of());
        when(useCaseGenerator.generate(eq(eng), any(), any(), any())).thenReturn(List.of(
                new UseCaseGenerator.GeneratedUseCase(
                        "여신심사 문서 자동 요약", "DOC_AUTOMATION", "PDF 재무제표 자동 추출",
                        "심사 서류 검토", "검토 시간 50% 단축", 5, 4, "HIGH", "LOW"
                ),
                new UseCaseGenerator.GeneratedUseCase(
                        "기존 중복 유스케이스", "AGENT", "중복", "심사", "효과", 3, 3, "LOW", "HIGH"
                )
        ));
        when(useCaseRepository.existsByEngagementIdAndTitle(1L, "여신심사 문서 자동 요약")).thenReturn(false);
        when(useCaseRepository.existsByEngagementIdAndTitle(1L, "기존 중복 유스케이스")).thenReturn(true);
        when(useCaseRepository.save(any(UseCase.class))).thenAnswer(inv -> inv.getArgument(0));

        List<AnalysisDto.UseCaseResponse> results = service.generateUseCases(1L);

        assertThat(results).hasSize(1);
        assertThat(results.get(0).priorityTier()).isEqualTo("QUICK_WIN");
        assertThat(results.get(0).selectedForArch()).isTrue();
    }

    @Test
    void 요구사항_코드_채번_시_삭제된_번호가_있어도_최댓값_다음_번호로_부여된다() {
        Engagement eng = new Engagement();
        eng.setId(1L);
        Requirement existing = new Requirement();
        existing.setReqCode("SEC-03");

        when(engagementService.findOrThrow(1L)).thenReturn(eng);
        when(requirementRepository.findByEngagementIdAndReqType(1L, "SECURITY")).thenReturn(List.of(existing));
        when(requirementRepository.save(any(Requirement.class))).thenAnswer(inv -> inv.getArgument(0));

        AnalysisDto.RequirementResponse created = service.createRequirement(1L, new AnalysisDto.RequirementRequest(
                null, null, "SECURITY", "PII 자동 마스킹", "전송 전 PII 치환", "100% 마스킹", "MUST", "규제"
        ));

        assertThat(created.reqCode()).isEqualTo("SEC-04");
    }
}
