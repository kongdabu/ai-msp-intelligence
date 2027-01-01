package com.aimsp.intelligence.domain.facing;

import com.aimsp.intelligence.ai.GeminiWorkCoordinator;
import com.aimsp.intelligence.ai.MeetingBriefGenerator;
import com.aimsp.intelligence.ai.MeetingNoteAnalyzer;
import com.aimsp.intelligence.domain.engagement.Engagement;
import com.aimsp.intelligence.domain.engagement.EngagementService;
import com.aimsp.intelligence.domain.radar.RadarSignalRepository;
import com.aimsp.intelligence.dto.FdeDto;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class CustomerFacingServiceTest {

    @Mock private EngagementService engagementService;
    @Mock private StakeholderRepository stakeholderRepository;
    @Mock private MeetingRepository meetingRepository;
    @Mock private MeetingActionItemRepository actionItemRepository;
    @Mock private RadarSignalRepository radarSignalRepository;
    @Mock private MeetingBriefGenerator meetingBriefGenerator;
    @Mock private MeetingNoteAnalyzer meetingNoteAnalyzer;

    private CustomerFacingService service;

    @BeforeEach
    void setUp() {
        service = new CustomerFacingService(
                engagementService,
                stakeholderRepository,
                meetingRepository,
                actionItemRepository,
                radarSignalRepository,
                new GeminiWorkCoordinator(),
                meetingBriefGenerator,
                meetingNoteAnalyzer,
                new ObjectMapper()
        );
    }

    @Test
    void 미팅_메모_AI_정리_시_요약과_구조화_결과와_액션아이템이_저장된다() {
        Engagement eng = new Engagement();
        eng.setId(1L);
        eng.setClientName("테스트금융");
        eng.setTitle("여신심사 AI Agent 구축");

        Meeting meeting = new Meeting();
        meeting.setId(10L);
        meeting.setEngagementId(1L);
        meeting.setTitle("현업 인터뷰 1차");
        meeting.setMeetingDate(LocalDateTime.now());
        meeting.setRawNotes("심사역이 1건당 40분 걸리는 서류 검토를 자동화하고 싶음. 다음주 금요일까지 샘플 제공 예정.");

        when(engagementService.findOrThrow(1L)).thenReturn(eng);
        when(meetingRepository.findByIdAndEngagementId(10L, 1L)).thenReturn(Optional.of(meeting));
        when(stakeholderRepository.findByEngagementIdOrderByCreatedAtAsc(1L)).thenReturn(List.of());
        when(meetingNoteAnalyzer.analyze(eq(eng), any(), eq(meeting)))
                .thenReturn(new MeetingNoteAnalyzer.AnalysisResult(
                        "여신 서류 검토 자동화 니즈 확인",
                        List.of("1차 PoC 범위를 기업여신 서류 요약으로 한정"),
                        List.of("심사역 1건당 40분 수작업 소요"),
                        List.of("망분리 내부망 RAG 검색 응답 3초 이내"),
                        List.of(new MeetingNoteAnalyzer.ExtractedAction(
                                "비식별 여신 샘플 30건 수령", "CLIENT", "심사팀", "2027-01-15", "HIGH"
                        ))
                ));
        when(meetingRepository.save(any(Meeting.class))).thenAnswer(inv -> inv.getArgument(0));
        when(actionItemRepository.save(any(MeetingActionItem.class))).thenAnswer(inv -> inv.getArgument(0));

        FdeDto.MeetingResponse response = service.analyzeMeetingNotes(1L, 10L, null);

        assertThat(response.aiSummary()).isEqualTo("여신 서류 검토 자동화 니즈 확인");
        assertThat(response.decisions()).containsExactly("1차 PoC 범위를 기업여신 서류 요약으로 한정");
        assertThat(response.painPoints()).containsExactly("심사역 1건당 40분 수작업 소요");
        assertThat(response.requirementCandidates()).containsExactly("망분리 내부망 RAG 검색 응답 3초 이내");

        ArgumentCaptor<MeetingActionItem> actionCaptor = ArgumentCaptor.forClass(MeetingActionItem.class);
        verify(actionItemRepository).save(actionCaptor.capture());
        MeetingActionItem savedAction = actionCaptor.getValue();
        assertThat(savedAction.getTitle()).isEqualTo("비식별 여신 샘플 30건 수령");
        assertThat(savedAction.getOwnerType()).isEqualTo("CLIENT");
        assertThat(savedAction.getDueDate()).isEqualTo(LocalDate.of(2027, 1, 15));
        assertThat(savedAction.getPriority()).isEqualTo("HIGH");
    }
}
