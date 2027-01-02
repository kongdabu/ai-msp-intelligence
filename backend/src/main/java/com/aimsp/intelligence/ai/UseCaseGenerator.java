package com.aimsp.intelligence.ai;

import com.aimsp.intelligence.domain.analysis.BusinessProcess;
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
 * 1단계 미팅 Pain Point 및 2단계 As-Is 업무 프로세스를 종합해 AX 유스케이스 후보와 가치·실현가능성 점수를 도출한다.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class UseCaseGenerator {

    private static final String SYSTEM_INSTRUCTION = """
            너는 한국 금융·공공·엔터프라이즈 AX 프로젝트를 이끄는 시니어 FDE이자 비즈니스 아키텍트다.
            제공된 고객 과제 정보, As-Is 업무 프로세스, 미팅에서 식별된 Pain Point를 바탕으로
            실제 PoC 및 본사업으로 추진할 만한 [AX 유스케이스 후보 4~6건]을 한국어 JSON으로 도출해줘.
            """ + PromptSanitizer.UNTRUSTED_DATA_DEFENSE_RULE + """

            [평가 기준]
            - category: RAG | AGENT | DOC_AUTOMATION | COPILOT | ANALYTICS | AIOPS 중 하나
            - businessValueScore: 1~5 (업무 시간 단축, 매출/품질 향상 등 비즈니스 가치)
            - feasibilityScore: 1~5 (데이터 준비도, 기술 성숙도, 망분리/규제 대응 용이성)
            - dataReadiness: HIGH | MEDIUM | LOW
            - regulatoryRisk: HIGH | MEDIUM | LOW

            [출력 형식 - JSON only]
            {
              "useCases": [
                {
                  "title": "유스케이스 제목",
                  "category": "AGENT",
                  "description": "구체적인 AI 적용 방식 및 업무 변화 설명",
                  "targetProcess": "대상 As-Is 업무 단계명",
                  "expectedEffect": "정량/정성 기대효과 (예: 심사 시간 40% 단축)",
                  "businessValueScore": 5,
                  "feasibilityScore": 4,
                  "dataReadiness": "MEDIUM",
                  "regulatoryRisk": "MEDIUM"
                }
              ]
            }
            """;

    private final GeminiApiClient geminiApiClient;
    private final PrivacyMaskingHelper privacyMaskingHelper;
    private final ObjectMapper objectMapper;

    public record GeneratedUseCase(
            String title,
            String category,
            String description,
            String targetProcess,
            String expectedEffect,
            int businessValueScore,
            int feasibilityScore,
            String dataReadiness,
            String regulatoryRisk
    ) {}

    public List<GeneratedUseCase> generate(Engagement engagement,
                                           List<Stakeholder> stakeholders,
                                           List<BusinessProcess> processes,
                                           List<Meeting> meetings) {
        PrivacyMaskingHelper.MaskingContext maskCtx = privacyMaskingHelper.buildContext(engagement, stakeholders);

        StringBuilder processText = new StringBuilder();
        if (processes.isEmpty()) {
            processText.append("- 등록된 As-Is 프로세스 없음 (과제 목표와 미팅 내용 중심으로 도출)\n");
        } else {
            for (BusinessProcess p : processes) {
                processText.append(String.format("%d. %s (담당:%s / 시스템:%s / 소요:%s)\n   - Pain Point: %s\n   - 데이터: %s\n",
                        p.getStepOrder(),
                        maskCtx.mask(p.getName()),
                        maskCtx.mask(nvl(p.getOwnerRole())),
                        maskCtx.mask(nvl(p.getCurrentSystem())),
                        nvl(p.getAvgDuration()),
                        maskCtx.mask(nvl(p.getPainPoints())),
                        maskCtx.mask(nvl(p.getDataSources()))));
            }
        }

        StringBuilder meetingText = new StringBuilder();
        for (Meeting m : meetings) {
            if (m.getAiSummary() != null && !m.getAiSummary().isBlank()) {
                meetingText.append(String.format("- [%s] 요약: %s\n", maskCtx.mask(m.getTitle()), maskCtx.mask(m.getAiSummary())));
            }
            if (m.getPainPointsJson() != null && !m.getPainPointsJson().isBlank()) {
                meetingText.append(String.format("  Pain Points: %s\n", maskCtx.mask(m.getPainPointsJson())));
            }
            if (m.getRequirementCandidatesJson() != null && !m.getRequirementCandidatesJson().isBlank()) {
                meetingText.append(String.format("  요구사항 후보: %s\n", maskCtx.mask(m.getRequirementCandidatesJson())));
            }
        }
        if (meetingText.isEmpty()) {
            meetingText.append("- 분석된 미팅 이력 없음\n");
        }

        String contextInfo = String.format("""
                - 고객사: %s / 산업: %s
                - 과제명: %s
                - 목표: %s
                - 클라우드 선호: %s / 망분리 정책: %s
                """,
                maskCtx.mask(engagement.getClientName()),
                engagement.getIndustry(),
                maskCtx.mask(engagement.getTitle()),
                maskCtx.mask(nvl(engagement.getObjective())),
                engagement.getCloudPreference(),
                engagement.getNetworkPolicy());

        String userPrompt = "[과제 정보]\n"
                + PromptSanitizer.wrapUntrustedText("untrusted-engagement-context", contextInfo, 4000)
                + "\n\n[As-Is 업무 프로세스]\n"
                + PromptSanitizer.wrapUntrustedText("untrusted-business-processes", processText.toString(), 12000)
                + "\n\n[미팅에서 식별된 Pain Point 및 요구사항 후보]\n"
                + PromptSanitizer.wrapUntrustedText("untrusted-meeting-findings", meetingText.toString(), 12000);

        String response = geminiApiClient.callForFde(SYSTEM_INSTRUCTION, userPrompt);
        if (response == null || response.isBlank()) {
            throw new AiApiUnavailableException("Gemini AX 유스케이스 도출 응답을 받지 못했습니다.");
        }

        try {
            JsonNode root = objectMapper.readTree(response);
            JsonNode arr = root.path("useCases");
            List<GeneratedUseCase> list = new ArrayList<>();
            if (arr.isArray()) {
                for (JsonNode n : arr) {
                    String title = maskCtx.unmask(n.path("title").asText("").trim());
                    if (title.isBlank()) continue;
                    list.add(new GeneratedUseCase(
                            title,
                            normalizeCategory(n.path("category").asText("AGENT")),
                            maskCtx.unmask(n.path("description").asText("")),
                            maskCtx.unmask(n.path("targetProcess").asText("")),
                            maskCtx.unmask(n.path("expectedEffect").asText("")),
                            clampScore(n.path("businessValueScore").asInt(3)),
                            clampScore(n.path("feasibilityScore").asInt(3)),
                            normalizeLevel(n.path("dataReadiness").asText("MEDIUM")),
                            normalizeLevel(n.path("regulatoryRisk").asText("MEDIUM"))
                    ));
                }
            }
            return list;
        } catch (AiApiUnavailableException e) {
            throw e;
        } catch (Exception e) {
            log.error("AX 유스케이스 JSON 파싱 실패: {}", e.getMessage(), e);
            throw new AiApiUnavailableException("AX 유스케이스 응답을 해석할 수 없습니다.");
        }
    }

    private int clampScore(int score) {
        return Math.max(1, Math.min(5, score));
    }

    private String normalizeCategory(String raw) {
        return switch (raw.trim().toUpperCase()) {
            case "RAG", "AGENT", "DOC_AUTOMATION", "COPILOT", "ANALYTICS", "AIOPS" -> raw.trim().toUpperCase();
            default -> "AGENT";
        };
    }

    private String normalizeLevel(String raw) {
        return switch (raw.trim().toUpperCase()) {
            case "HIGH", "MEDIUM", "LOW" -> raw.trim().toUpperCase();
            default -> "MEDIUM";
        };
    }

    private String nvl(String v) {
        return v == null || v.isBlank() ? "미입력" : v;
    }
}
