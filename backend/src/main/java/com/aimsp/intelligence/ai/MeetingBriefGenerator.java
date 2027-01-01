package com.aimsp.intelligence.ai;

import com.aimsp.intelligence.domain.engagement.Engagement;
import com.aimsp.intelligence.domain.facing.Meeting;
import com.aimsp.intelligence.domain.facing.Stakeholder;
import com.aimsp.intelligence.domain.radar.RadarSignal;
import com.aimsp.intelligence.exception.AiApiUnavailableException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * 고객 과제 맥락·이해관계자·최근 Radar 산업 신호를 바탕으로 FDE용 미팅 준비 브리프를 생성한다.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class MeetingBriefGenerator {

    private static final String PROMPT_TEMPLATE = """
            너는 한국 금융·공공·엔터프라이즈 AX 프로젝트를 주도하는 시니어 FDE(Forward Deployed Engineer)다.
            아래 고객 과제 현황, 이해관계자 맵, 미팅 정보, 최근 산업 동향(Radar)을 바탕으로
            곧 진행할 고객 미팅에서 즉시 활용할 수 있는 [미팅 준비 브리프]를 한국어 JSON으로 작성해줘.

            [고객 과제 정보]
            - 고객사: %s
            - 산업: %s
            - 과제명: %s
            - 목표: %s
            - 단계: %s / 선호 클라우드: %s / 망분리 정책: %s

            [이해관계자 현황]
            %s

            [이번 미팅 정보]
            - 제목: %s
            - 유형: %s
            - 참석자: %s
            - 사전 메모: %s

            [참고 가능한 최근 AI 산업 동향 (Radar)]
            %s

            [출력 형식 - JSON only]
            {
              "objective": "이번 미팅에서 반드시 달성해야 할 핵심 목표 1~2문장",
              "talkingPoints": ["고객 설득·논의 포인트 1", "포인트 2", "포인트 3"],
              "expectedQuestions": [
                {"question": "이해관계자 관점의 예상 질문 1", "suggestedAnswer": "구체적 대응 논리"},
                {"question": "예상 질문 2", "suggestedAnswer": "구체적 대응 논리"}
              ],
              "checklist": ["반드시 확인해야 할 기술/업무/보안 질문 1", "확인 항목 2", "확인 항목 3"],
              "radarContext": ["미팅에서 인용할 만한 시장/경쟁 동향 포인트 1", "포인트 2"]
            }
            """;

    private final GeminiApiClient geminiApiClient;
    private final PrivacyMaskingHelper privacyMaskingHelper;
    private final ObjectMapper objectMapper;

    public String generateBriefJson(Engagement engagement,
                                    List<Stakeholder> stakeholders,
                                    Meeting meeting,
                                    List<RadarSignal> radarSignals) {
        PrivacyMaskingHelper.MaskingContext maskCtx = privacyMaskingHelper.buildContext(engagement, stakeholders);

        StringBuilder stakeholderText = new StringBuilder();
        if (stakeholders == null || stakeholders.isEmpty()) {
            stakeholderText.append("- 등록된 이해관계자 없음\n");
        } else {
            for (Stakeholder s : stakeholders) {
                stakeholderText.append(String.format("- %s (%s / %s) | 영향도:%s | 태도:%s | 관심사:%s\n",
                        maskCtx.mask(s.getName()),
                        nvl(s.getDepartment()),
                        nvl(s.getRoleTitle()),
                        s.getInfluenceLevel(),
                        s.getStance(),
                        maskCtx.mask(nvl(s.getKeyConcerns()))));
            }
        }

        StringBuilder radarText = new StringBuilder();
        if (radarSignals == null || radarSignals.isEmpty()) {
            radarText.append("- 최근 등록된 산업 신호 없음\n");
        } else {
            int limit = Math.min(5, radarSignals.size());
            for (int i = 0; i < limit; i++) {
                RadarSignal sig = radarSignals.get(i);
                radarText.append(String.format("- %s: %s (영향도:%d)\n", sig.getTitle(), sig.getFact(), sig.getImpactScore()));
            }
        }

        String prompt = String.format(
                PROMPT_TEMPLATE,
                maskCtx.mask(engagement.getClientName()),
                engagement.getIndustry(),
                maskCtx.mask(engagement.getTitle()),
                maskCtx.mask(nvl(engagement.getObjective())),
                engagement.getStage(),
                engagement.getCloudPreference(),
                engagement.getNetworkPolicy(),
                stakeholderText,
                maskCtx.mask(meeting.getTitle()),
                meeting.getMeetingType(),
                maskCtx.mask(nvl(meeting.getAttendees())),
                maskCtx.mask(nvl(meeting.getRawNotes())),
                radarText
        );

        String response = geminiApiClient.call(prompt);
        if (response == null || response.isBlank()) {
            throw new AiApiUnavailableException("Gemini 미팅 준비 브리프 생성 응답을 받지 못했습니다.");
        }

        try {
            JsonNode root = objectMapper.readTree(response);
            Map<String, Object> normalized = new LinkedHashMap<>();
            normalized.put("objective", maskCtx.unmask(root.path("objective").asText("")));
            normalized.put("talkingPoints", readStringList(root.path("talkingPoints"), maskCtx));
            normalized.put("checklist", readStringList(root.path("checklist"), maskCtx));
            normalized.put("radarContext", readStringList(root.path("radarContext"), maskCtx));

            List<Map<String, String>> questions = new ArrayList<>();
            JsonNode qNodes = root.path("expectedQuestions");
            if (qNodes.isArray()) {
                for (JsonNode q : qNodes) {
                    Map<String, String> item = new LinkedHashMap<>();
                    item.put("question", maskCtx.unmask(q.path("question").asText("")));
                    item.put("suggestedAnswer", maskCtx.unmask(q.path("suggestedAnswer").asText("")));
                    if (!item.get("question").isBlank()) {
                        questions.add(item);
                    }
                }
            }
            normalized.put("expectedQuestions", questions);
            return objectMapper.writeValueAsString(normalized);
        } catch (AiApiUnavailableException e) {
            throw e;
        } catch (Exception e) {
            log.error("미팅 준비 브리프 JSON 파싱 실패: {}", e.getMessage(), e);
            throw new AiApiUnavailableException("미팅 준비 브리프 응답을 해석할 수 없습니다.");
        }
    }

    private List<String> readStringList(JsonNode node, PrivacyMaskingHelper.MaskingContext maskCtx) {
        List<String> list = new ArrayList<>();
        if (node != null && node.isArray()) {
            for (JsonNode item : node) {
                String text = maskCtx.unmask(item.asText("").trim());
                if (!text.isBlank()) list.add(text);
            }
        }
        return list;
    }

    private String nvl(String value) {
        return value == null || value.isBlank() ? "미입력" : value;
    }
}
