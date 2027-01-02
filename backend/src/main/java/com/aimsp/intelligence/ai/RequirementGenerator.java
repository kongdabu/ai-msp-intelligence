package com.aimsp.intelligence.ai;

import com.aimsp.intelligence.domain.analysis.BusinessProcess;
import com.aimsp.intelligence.domain.analysis.UseCase;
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
 * 선택된 유스케이스·As-Is 프로세스·미팅 요구사항 후보를 바탕으로 기능/비기능/보안/연계/데이터 요구사항 초안을 생성한다.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class RequirementGenerator {

    private static final String SYSTEM_INSTRUCTION = """
            너는 한국 금융·공공 엔터프라이즈 AX 시스템의 수석 솔루션 아키텍트 겸 BA다.
            제공된 선택 AX 유스케이스, As-Is 시스템/프로세스, 미팅 요구사항 후보, 보안/망분리 정책을 바탕으로
            3단계 상세 아키텍처 설계의 직접 입력이 되는 [요구사항 정의서 초안 8~12건]을 한국어 JSON으로 작성해줘.
            """ + PromptSanitizer.UNTRUSTED_DATA_DEFENSE_RULE + """

            [규칙]
            - reqType은 FUNCTIONAL, NON_FUNCTIONAL, SECURITY, INTEGRATION, DATA 5가지를 균형 있게 포함한다.
            - 특히 금융/공공 망분리, 개인정보/PII 마스킹, 감사 로그, 성능/SLA, 레거시 시스템 연계를 빠뜨리지 마라.
            - priority: MUST | SHOULD | COULD 중 하나
            - sourceTrace: 근거 출처 (예: "유스케이스: 여신서류 요약", "미팅: 현업 인터뷰 1차", "규제: 금융 망분리")

            [출력 형식 - JSON only]
            {
              "requirements": [
                {
                  "reqType": "FUNCTIONAL",
                  "title": "요구사항 제목",
                  "description": "구체적인 요구사항 상세 명세",
                  "acceptanceCriteria": "검증 가능한 수용 기준 (정량 수치 포함 권장)",
                  "priority": "MUST",
                  "sourceTrace": "유스케이스 또는 미팅 출처"
                }
              ]
            }
            """;

    private final GeminiApiClient geminiApiClient;
    private final PrivacyMaskingHelper privacyMaskingHelper;
    private final ObjectMapper objectMapper;

    public record GeneratedRequirement(
            String reqType,
            String title,
            String description,
            String acceptanceCriteria,
            String priority,
            String sourceTrace
    ) {}

    public List<GeneratedRequirement> generate(Engagement engagement,
                                               List<Stakeholder> stakeholders,
                                               List<UseCase> useCases,
                                               List<BusinessProcess> processes,
                                               List<Meeting> meetings) {
        PrivacyMaskingHelper.MaskingContext maskCtx = privacyMaskingHelper.buildContext(engagement, stakeholders);

        StringBuilder ucText = new StringBuilder();
        List<UseCase> selected = useCases.stream().filter(UseCase::isSelectedForArch).toList();
        if (selected.isEmpty()) selected = useCases;
        for (UseCase u : selected) {
            ucText.append(String.format("- [%s / %s] %s: %s (기대효과: %s)\n",
                    u.getCategory(), u.getPriorityTier(),
                    maskCtx.mask(u.getTitle()),
                    maskCtx.mask(nvl(u.getDescription())),
                    maskCtx.mask(nvl(u.getExpectedEffect()))));
        }
        if (ucText.isEmpty()) ucText.append("- 등록된 유스케이스 없음\n");

        StringBuilder procText = new StringBuilder();
        for (BusinessProcess p : processes) {
            procText.append(String.format("- %s (사용 시스템: %s / 데이터: %s)\n",
                    maskCtx.mask(p.getName()),
                    maskCtx.mask(nvl(p.getCurrentSystem())),
                    maskCtx.mask(nvl(p.getDataSources()))));
        }
        if (procText.isEmpty()) procText.append("- 등록된 프로세스 없음\n");

        StringBuilder reqCandText = new StringBuilder();
        for (Meeting m : meetings) {
            if (m.getRequirementCandidatesJson() != null && !m.getRequirementCandidatesJson().isBlank()) {
                reqCandText.append(String.format("- [%s]: %s\n",
                        maskCtx.mask(m.getTitle()), maskCtx.mask(m.getRequirementCandidatesJson())));
            }
        }
        if (reqCandText.isEmpty()) reqCandText.append("- 미팅 요구사항 후보 없음\n");

        String contextInfo = String.format("""
                - 고객사: %s / 산업: %s
                - 과제명: %s
                - 클라우드 선호: %s / 망분리 정책: %s
                """,
                maskCtx.mask(engagement.getClientName()),
                engagement.getIndustry(),
                maskCtx.mask(engagement.getTitle()),
                engagement.getCloudPreference(),
                engagement.getNetworkPolicy());

        String userPrompt = "[과제 정보]\n"
                + PromptSanitizer.wrapUntrustedText("untrusted-engagement-context", contextInfo, 3000)
                + "\n\n[아키텍처 설계 대상 유스케이스]\n"
                + PromptSanitizer.wrapUntrustedText("untrusted-use-cases", ucText.toString(), 12000)
                + "\n\n[As-Is 시스템 및 프로세스]\n"
                + PromptSanitizer.wrapUntrustedText("untrusted-business-processes", procText.toString(), 10000)
                + "\n\n[미팅에서 나온 요구사항 후보]\n"
                + PromptSanitizer.wrapUntrustedText("untrusted-meeting-requirements", reqCandText.toString(), 10000);

        String response = geminiApiClient.callForFde(SYSTEM_INSTRUCTION, userPrompt);
        if (response == null || response.isBlank()) {
            throw new AiApiUnavailableException("Gemini 요구사항 초안 생성 응답을 받지 못했습니다.");
        }

        try {
            JsonNode root = objectMapper.readTree(response);
            JsonNode arr = root.path("requirements");
            List<GeneratedRequirement> list = new ArrayList<>();
            if (arr.isArray()) {
                for (JsonNode n : arr) {
                    String title = maskCtx.unmask(n.path("title").asText("").trim());
                    if (title.isBlank()) continue;
                    list.add(new GeneratedRequirement(
                            normalizeType(n.path("reqType").asText("FUNCTIONAL")),
                            title,
                            maskCtx.unmask(n.path("description").asText("")),
                            maskCtx.unmask(n.path("acceptanceCriteria").asText("")),
                            normalizePriority(n.path("priority").asText("MUST")),
                            maskCtx.unmask(n.path("sourceTrace").asText(""))
                    ));
                }
            }
            return list;
        } catch (AiApiUnavailableException e) {
            throw e;
        } catch (Exception e) {
            log.error("요구사항 초안 JSON 파싱 실패: {}", e.getMessage(), e);
            throw new AiApiUnavailableException("요구사항 초안 응답을 해석할 수 없습니다.");
        }
    }

    private String normalizeType(String raw) {
        return switch (raw.trim().toUpperCase()) {
            case "FUNCTIONAL", "NON_FUNCTIONAL", "SECURITY", "INTEGRATION", "DATA" -> raw.trim().toUpperCase();
            default -> "FUNCTIONAL";
        };
    }

    private String normalizePriority(String raw) {
        return switch (raw.trim().toUpperCase()) {
            case "MUST", "SHOULD", "COULD" -> raw.trim().toUpperCase();
            default -> "MUST";
        };
    }

    private String nvl(String v) {
        return v == null || v.isBlank() ? "미입력" : v;
    }
}
