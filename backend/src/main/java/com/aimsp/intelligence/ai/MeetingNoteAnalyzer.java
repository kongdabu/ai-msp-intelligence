package com.aimsp.intelligence.ai;

import com.aimsp.intelligence.domain.engagement.Engagement;
import com.aimsp.intelligence.domain.facing.Meeting;
import com.aimsp.intelligence.domain.facing.Stakeholder;
import com.aimsp.intelligence.exception.AiApiUnavailableException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;

/**
 * 미팅 메모 원문을 분석하여 요약, 결정 사항, Pain Point, 요구사항 후보, 액션 아이템을 구조화한다.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class MeetingNoteAnalyzer {

    private static final String SYSTEM_INSTRUCTION = """
            너는 한국 엔터프라이즈 AX 과제를 수행하는 시니어 FDE(Forward Deployed Engineer)이자 비즈니스 애널리스트다.
            제공된 고객 미팅 메모 원문을 정밀 분석하여, 후속 업무 분석(유스케이스/요구사항) 및 아키텍처 설계에 바로 활용할 수 있도록 구조화해줘.
            """ + PromptSanitizer.UNTRUSTED_DATA_DEFENSE_RULE + """

            [출력 형식 - JSON only]
            {
              "summary": "미팅 핵심 내용 요약 (3~5문장, 한국어)",
              "decisions": ["확정되거나 합의된 결정 사항 1", "결정 사항 2"],
              "painPoints": ["고객 현업/IT의 구체적 애로사항(Pain Point) 1", "Pain Point 2"],
              "requirementCandidates": ["아키텍처·기능·보안·성능 관점의 요구사항 후보 1", "요구사항 후보 2"],
              "actionItems": [
                {
                  "title": "구체적 후속 액션",
                  "ownerType": "FDE | CLIENT | JOINT 중 하나",
                  "ownerName": "담당자 또는 부서명 (불명확하면 미정)",
                  "dueDate": "YYYY-MM-DD 형식 (언급 없으면 빈 문자열)",
                  "priority": "HIGH | MEDIUM | LOW 중 하나"
                }
              ]
            }
            """;

    private final GeminiApiClient geminiApiClient;
    private final PrivacyMaskingHelper privacyMaskingHelper;
    private final ObjectMapper objectMapper;

    public record ExtractedAction(
            String title,
            String ownerType,
            String ownerName,
            String dueDate,
            String priority
    ) {}

    public record AnalysisResult(
            String summary,
            List<String> decisions,
            List<String> painPoints,
            List<String> requirementCandidates,
            List<ExtractedAction> actionItems
    ) {}

    public AnalysisResult analyze(Engagement engagement, List<Stakeholder> stakeholders, Meeting meeting) {
        if (meeting.getRawNotes() == null || meeting.getRawNotes().isBlank()) {
            throw new IllegalArgumentException("분석할 미팅 메모 원문이 비어 있습니다.");
        }

        PrivacyMaskingHelper.MaskingContext maskCtx = privacyMaskingHelper.buildContext(engagement, stakeholders);
        String contextInfo = String.format("""
                - 고객사: %s / 산업: %s
                - 과제명: %s
                - 미팅명: %s (%s)
                """,
                maskCtx.mask(engagement.getClientName()),
                engagement.getIndustry(),
                maskCtx.mask(engagement.getTitle()),
                maskCtx.mask(meeting.getTitle()),
                meeting.getMeetingType());
        String userPrompt = "[과제 정보]\n"
                + PromptSanitizer.wrapUntrustedText("untrusted-engagement-context", contextInfo, 2000)
                + "\n\n[미팅 메모 원문]\n"
                + PromptSanitizer.wrapUntrustedText("untrusted-meeting-notes", maskCtx.mask(meeting.getRawNotes()), 30000);

        String response = geminiApiClient.callForFde(SYSTEM_INSTRUCTION, userPrompt);
        if (response == null || response.isBlank()) {
            throw new AiApiUnavailableException("Gemini 미팅 메모 분석 응답을 받지 못했습니다.");
        }

        try {
            JsonNode root = objectMapper.readTree(response);
            String summary = maskCtx.unmask(root.path("summary").asText(""));
            List<String> decisions = readStringList(root.path("decisions"), maskCtx);
            List<String> painPoints = readStringList(root.path("painPoints"), maskCtx);
            List<String> reqCandidates = readStringList(root.path("requirementCandidates"), maskCtx);

            List<ExtractedAction> actions = new ArrayList<>();
            JsonNode actionNodes = root.path("actionItems");
            if (actionNodes.isArray()) {
                for (JsonNode a : actionNodes) {
                    String title = maskCtx.unmask(a.path("title").asText("").trim());
                    if (title.isBlank()) continue;
                    actions.add(new ExtractedAction(
                            title,
                            normalizeOwnerType(a.path("ownerType").asText("FDE")),
                            maskCtx.unmask(a.path("ownerName").asText("")),
                            a.path("dueDate").asText("").trim(),
                            normalizePriority(a.path("priority").asText("MEDIUM"))
                    ));
                }
            }
            return new AnalysisResult(summary, decisions, painPoints, reqCandidates, actions);
        } catch (AiApiUnavailableException e) {
            throw e;
        } catch (Exception e) {
            log.error("미팅 메모 분석 JSON 파싱 실패: {}", e.getMessage(), e);
            throw new AiApiUnavailableException("미팅 메모 분석 결과를 해석할 수 없습니다.");
        }
    }

    private List<String> readStringList(JsonNode node, PrivacyMaskingHelper.MaskingContext maskCtx) {
        List<String> result = new ArrayList<>();
        if (node != null && node.isArray()) {
            for (JsonNode item : node) {
                String text = maskCtx.unmask(item.asText("").trim());
                if (!text.isBlank()) result.add(text);
            }
        }
        return result;
    }

    private String normalizeOwnerType(String raw) {
        if (raw == null) return "FDE";
        return switch (raw.trim().toUpperCase()) {
            case "CLIENT", "JOINT", "FDE" -> raw.trim().toUpperCase();
            default -> "FDE";
        };
    }

    private String normalizePriority(String raw) {
        if (raw == null) return "MEDIUM";
        return switch (raw.trim().toUpperCase()) {
            case "HIGH", "MEDIUM", "LOW" -> raw.trim().toUpperCase();
            default -> "MEDIUM";
        };
    }
}
