package com.aimsp.intelligence.ai;

import com.aimsp.intelligence.domain.analysis.BusinessProcess;
import com.aimsp.intelligence.domain.analysis.Requirement;
import com.aimsp.intelligence.domain.analysis.UseCase;
import com.aimsp.intelligence.domain.architecture.ArchitecturePattern;
import com.aimsp.intelligence.domain.architecture.ArchitectureQaLog;
import com.aimsp.intelligence.domain.architecture.ArchitectureRevision;
import com.aimsp.intelligence.domain.engagement.Engagement;
import com.aimsp.intelligence.domain.facing.Meeting;
import com.aimsp.intelligence.domain.facing.Stakeholder;
import com.aimsp.intelligence.exception.AiApiUnavailableException;
import com.fasterxml.jackson.core.json.JsonReadFeature;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.*;
import java.util.function.BiConsumer;

/**
 * 1·2단계 산출물 + 사용자 현황·질문을 입력으로 받아
 * [1. 멀티 옵션 탐색(OSS / AWS·Azure·GCP / GCP+OSS) → 2. HLD+LLD 상세설계서 집필 → 3. 크리틱 자체 검증 & 보완 루프]
 * 를 수행하는 Agentic 아키텍처 상세설계 오케스트레이터다.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class ArchitectureAgentOrchestrator {

    private static final String STEP1_OPTION_SYSTEM = """
            너는 한국 금융·공공·엔터프라이즈 AX 시스템을 총괄하는 수석 엔터프라이즈 아키텍트(Principal FDE Architect)다.
            제공된 1단계(고객 현황·미팅)와 2단계(As-Is 프로세스·AX 유스케이스·요구사항) 정보, 그리고 사용자의 최신 현황·질문을 분석하여
            고객에게 제안할 최적의 아키텍처 옵션을 비교 평가해줘.
            """ + PromptSanitizer.UNTRUSTED_DATA_DEFENSE_RULE + """

            [반드시 비교해야 할 3개 축 (총 3~5개 옵션)]
            1. OSS_OPTIMAL: 오픈소스 기반 최적 조합 (vLLM/SGLang, LangGraph, Qdrant/pgvector, LiteLLM, Keycloak, Langfuse, Kubernetes/망분리 대응)
            2. Global CSP 네이티브: 고객 환경에 맞는 AWS_NATIVE(Bedrock/AgentCore/OpenSearch/EKS), AZURE_NATIVE(Azure OpenAI/AI Foundry/AI Search/AKS), GCP_NATIVE(Vertex AI/Agent Builder/AlloyDB/GKE) 중 적합한 1~2개 이상
            3. GCP_OSS_HYBRID: GCP 인프라·데이터·모델가든(GKE/Cloud Run, Vertex AI Model Garden, Cloud SQL pgvector/BigQuery) + 오픈소스 오케스트레이션·게이트웨이·관측성(LangGraph, LiteLLM, Langfuse 등) 최적 하이브리드 조합

            [출력 형식 - JSON only]
            {
              "recommendedOption": "OSS_OPTIMAL | AWS_NATIVE | AZURE_NATIVE | GCP_NATIVE | GCP_OSS_HYBRID 중 최종 추천 1개",
              "recommendedTitle": "추천 아키텍처 제목 (예: 금융 망분리 대응 GCP + 오픈소스 하이브리드 Agent 플랫폼)",
              "changeSummary": "이전 버전 대비 변경 핵심 요약 (초기 버전이면 '초기 다중 옵션 비교 및 상세설계 수립')",
              "executiveSummary": "경영진·CIO 대상 핵심 설계 방향 및 추천 사유 요약 (4~6문장)",
              "optionMatrix": [
                {
                  "optionCode": "OSS_OPTIMAL",
                  "optionName": "오픈소스 최적 조합 (On-Premise / Sovereign AI)",
                  "fitScore": 88,
                  "recommended": false,
                  "coreStack": ["vLLM", "LangGraph", "Qdrant", "LiteLLM", "Keycloak", "Langfuse"],
                  "estimatedMonthlyCost": "월 1,200~1,800만원 (GPU 서버 인프라 기준)",
                  "buildDuration": "10~14주",
                  "securityCompliance": "물리 망분리·데이터 주권 최상",
                  "vendorLockIn": "낮음",
                  "opsComplexity": "높음 (전담 MLOps 인력 필요)",
                  "pros": "데이터 완전 내부 통제, 토큰 종량 과금 없음",
                  "cons": "초기 GPU 확보 및 오픈소스 업그레이드 운영 부담",
                  "bestFor": "물리적 망분리 필수 금융·공공 핵심 업무"
                }
              ]
            }
            """;

    private static final String STEP2_DESIGN_SYSTEM = """
            너는 한국 엔터프라이즈 AX 상세설계서(SDS: Software & System Detailed Design Specification)를 집필하는 수석 아키텍트다.
            제공된 [과제 컨텍스트], [1단계 멀티 옵션 비교 결과], [사용자 현황/질문]을 바탕으로
            고객에게 즉시 제안하고 구축에 착수할 수 있는 수준의 **HLD + LLD 상세설계서**를 작성해줘.
            """ + PromptSanitizer.UNTRUSTED_DATA_DEFENSE_RULE + """

            [상세설계서 필수 구성 (detailedDesignMd 마크다운 본문에 7개 챕터 모두 포함)]
            - 실무 제안·구축에 바로 활용할 수 있는 충분한 상세도(표·컴포넌트 스펙·수치·인터페이스)를 유지하되, 반드시 완전하고 유효한 단일 JSON 객체로 끝까지 닫아 응답하라.
            - complianceChecklist는 핵심 4~8건, adrs는 핵심 3~5건으로 정리하라.
            ## 1. 설계 개요 및 아키텍처 원칙
            ## 2. 최적 솔루션 조합 선정 근거 (OSS / Global CSP / GCP+OSS 비교 요약)
            ## 3. 컴포넌트별 상세 기술 명세 (모델 서빙, Agent 오케스트레이션, RAG·벡터DB, AI Gateway·Guardrails, 인증/권한, LLMOps·관측성)
            ## 4. 데이터 파이프라인 및 레거시 시스템 연계 인터페이스 (API 스펙, 비동기 처리, 장애 격리)
            ## 5. 보안·망분리·금융/공공 컴플라이언스 설계 (PII 마스킹, 감사 로그, RBAC, 모델 리스크 관리)
            ## 6. 비기능·사이징·FinOps 비용 모델 (동시성/TPS 사이징, HA/DR, 월간 인프라·토큰 추정)
            ## 7. 단계별 이행 로드맵 (PoC → Pilot → Prod) 및 핵심 리스크 완화 전략

            [Mermaid 다이어그램 필수 3종]
            - 반드시 Mermaid v13 호환 문법(flowchart TD, flowchart LR, sequenceDiagram)만 사용하라.
            - 노드 라벨(`A["라벨 (설명)"]`)뿐만 아니라 **화살표 엣지 라벨(`A -.->|"라벨 (설명)"| B`, `A -->|"API 호출 (HTTPS)"| B`)과 subgraph 제목에도 괄호 `()`, 대괄호 `[]`, 슬래시 `/` 등 특수문자가 있으면 반드시 큰따옴표(`"..."`)로 감싸라.**
            1) 시스템 논리·컴포넌트 아키텍처 (flowchart TD)
            2) 핵심 Agent/RAG 실행 시퀀스 및 가드레일 흐름 (sequenceDiagram)
            3) 배포·네트워크·망분리 토폴로지 (flowchart LR)

            [출력 형식 - JSON only]
            {
              "detailedDesignMd": "## 1. 설계 개요... (충실하고 구체적인 실무 마크다운 전문)",
              "mermaidDiagrams": [
                {"title": "시스템 논리 아키텍처", "type": "COMPONENT", "code": "flowchart TD\\n  ..."},
                {"title": "Agentic RAG 실행 시퀀스", "type": "SEQUENCE", "code": "sequenceDiagram\\n  ..."},
                {"title": "네트워크 및 배포 토폴로지", "type": "DEPLOYMENT", "code": "flowchart LR\\n  ..."}
              ],
              "finops": {
                "sizingAssumption": "일 활성 사용자 300명, 일 요청 5,000건 기준",
                "monthlyInfraCost": "월 650만원",
                "monthlyTokenCost": "월 320만원",
                "monthlyOpsCost": "월 250만원",
                "totalEstimatedMonthly": "월 1,220만원",
                "costOptimizationTips": ["프롬프트 캐싱 및 시맨틱 캐시 적용", "단순 분류는 경량 모델 라우팅"]
              },
              "complianceChecklist": [
                {"category": "망분리/네트워크", "item": "외부 인터넷 차단 및 프라이빗 엔드포인트 경유", "status": "PASS", "designEvidence": "VPC Private Service Connect + AI Gateway 적용"},
                {"category": "개인정보/신용정보", "item": "LLM 전송 전 PII/민감정보 탐지 및 마스킹", "status": "PASS", "designEvidence": "AI Gateway 내 PII Masking Filter 필수 경유"},
                {"category": "감사추적", "item": "모든 프롬프트·응답·도구 호출 이력 불변 로깅", "status": "PASS", "designEvidence": "Langfuse/OpenTelemetry + WORM 스토리지 적재"},
                {"category": "모델 거버넌스", "item": "할루시네이션 평가·가드레일 및 Human-in-the-Loop 승인", "status": "PARTIAL", "designEvidence": "고위험 업무 결재 단계에 담당자 승인 게이트 배치"}
              ],
              "adrs": [
                {
                  "title": "핵심 아키텍처 스택 선정",
                  "context": "의사결정 배경",
                  "optionsConsidered": "검토한 대안(OSS vs CSP vs GCP+OSS)",
                  "decision": "최종 결정 및 근거",
                  "consequences": "기대 효과 및 감수할 트레이드오프"
                }
              ]
            }
            """;

    private static final String STEP3_CRITIC_SYSTEM = """
            너는 금융·공공 엔터프라이즈 AI 아키텍처 심의위원장(Architecture Critic & Reviewer)이다.
            제공된 [고객 요구사항 및 제약 조건]과 [생성된 상세설계서 초안]을 엄격하게 교차 검증해줘.
            """ + PromptSanitizer.UNTRUSTED_DATA_DEFENSE_RULE + """

            [검증 항목]
            1. MUST 요구사항 및 사용자 질문이 구체적으로 반영되었는가?
            2. 망분리·PII 마스킹·감사 로그·권한 제어가 실현 가능하게 설계되었는가?
            3. OSS / Global CSP / GCP+OSS 비교 근거와 기술 스택 간 정합성(호환성)이 타당한가?
            4. 사이징/FinOps 비용 추정과 이행 로드맵이 현실적인가?

            [출력 형식 - JSON only]
            {
              "overallScore": 86,
              "needsRefinement": false,
              "strengths": ["잘 설계된 점 1", "강점 2"],
              "issues": ["보완이 필요한 구체적 결함 또는 누락 사항 1"],
              "refinementInstructions": "보완이 필요한 경우 상세설계서에 반드시 추가·수정해야 할 구체적 지시사항"
            }
            """;

    private static final String QA_SYSTEM_INSTRUCTION = """
            너는 이 고객 과제의 담당 수석 FDE 아키텍트다.
            제공된 현재 아키텍처 버전의 [상세설계서(HLD+LLD)], [Mermaid 다이어그램 코드], [이전 수정 질의응답 이력]과 고객 과제 컨텍스트를 바탕으로,
            FDE가 설계서나 다이어그램을 보고 제기한 [수정 검토 질문 또는 변경 요청]에 대해 명확하고 실무적인 답변과 구체적 수정 제안을 제시해줘.
            지금은 실제 설계서 전체를 재작성하는 단계가 아니라, 사용자가 '적용 요청'을 누르기 전 수정 방향을 검증·합의하는 질의응답 단계다.
            - 다이어그램 수정 관련 질문이라면 제공된 Mermaid 코드의 실제 노드·컴포넌트·흐름을 구체적으로 언급하며 변경 방안을 설명해줘.
            - 이전 Q&A 대화 이력이 있다면 앞선 합의 내용의 맥락을 이어서 일관되게 답변해줘.
            """ + PromptSanitizer.UNTRUSTED_DATA_DEFENSE_RULE + """

            [출력 형식 - JSON only]
            {
              "answer": "실무적으로 바로 검토하고 합의할 수 있는 상세 답변 및 구체적 수정안 (마크다운 가능, 한국어)",
              "impactSummary": "사용자가 '적용 요청' 시 다음 버전(vN+1)의 상세설계서·Mermaid 다이어그램·비용·보안에 반영해야 할 핵심 수정 지시사항 요약 (2~4문장)"
            }
            """;

    private final GeminiApiClient geminiApiClient;
    private final PrivacyMaskingHelper privacyMaskingHelper;
    private final ObjectMapper objectMapper;

    public record GeneratedAdr(
            String title,
            String context,
            String optionsConsidered,
            String decision,
            String consequences
    ) {}

    public record AgentDesignResult(
            String title,
            String recommendedOption,
            String changeSummary,
            String executiveSummary,
            String optionMatrixJson,
            String detailedDesignMd,
            String mermaidDiagramsJson,
            String finopsJson,
            String criticReportJson,
            String complianceJson,
            String agentTraceJson,
            List<GeneratedAdr> adrs
    ) {}

    public record QaResult(String answer, String impactSummary) {}

    public AgentDesignResult runAgenticDesign(
            Engagement engagement,
            List<Stakeholder> stakeholders,
            List<Meeting> meetings,
            List<BusinessProcess> processes,
            List<UseCase> useCases,
            List<Requirement> requirements,
            List<ArchitecturePattern> patterns,
            ArchitectureRevision parentRevision,
            String focusOption,
            String userPrompt,
            BiConsumer<String, Integer> progressCallback
    ) {
        PrivacyMaskingHelper.MaskingContext maskCtx = privacyMaskingHelper.buildContext(engagement, stakeholders);
        List<Map<String, Object>> trace = new ArrayList<>();

        String fullContext = buildEngagementContext(engagement, stakeholders, meetings, processes, useCases, requirements, maskCtx);
        String parentContext = buildParentContext(parentRevision, maskCtx);
        String patternContext = buildPatternContext(patterns);
        String maskedUserPrompt = maskCtx.mask(nvl(userPrompt, "초기 상세설계 도출 (별도 추가 질문 없음)"));
        String safeFocus = (focusOption == null || focusOption.isBlank()) ? "AUTO" : focusOption.trim().toUpperCase();

        // ── Step 1: 컨텍스트 종합 & 멀티 옵션 탐색 ──
        progressCallback.accept("SYNTHESIZING_OPTIONS", 20);
        trace.add(traceEntry("1. 컨텍스트 종합 및 멀티 옵션 탐색", "OSS / Global CSP(AWS·Azure·GCP) / GCP+OSS 옵션 비교 시작"));

        String step1UserPrompt = "[과제 컨텍스트]\n"
                + PromptSanitizer.wrapUntrustedText("untrusted-engagement-context", fullContext, 20000)
                + "\n\n[이전 버전 컨텍스트 (있는 경우)]\n"
                + PromptSanitizer.wrapUntrustedText("untrusted-parent-revision", parentContext, 10000)
                + "\n\n[사용자가 제시한 최신 현황 · 질문 · 제약 조건]\n"
                + "- 집중 검토 옵션 요청: " + PromptSanitizer.sanitizePlainText(safeFocus, 60) + "\n"
                + PromptSanitizer.wrapUntrustedText("untrusted-user-prompt", maskedUserPrompt, 12000)
                + "\n\n[참고 가능한 레퍼런스 패턴]\n"
                + PromptSanitizer.wrapUntrustedText("untrusted-reference-patterns", patternContext, 4000);

        String step1Raw = callGeminiOrThrow(
                STEP1_OPTION_SYSTEM,
                step1UserPrompt,
                "멀티 옵션 아키텍처 탐색"
        );
        JsonNode step1Node = parseJsonOrThrow(step1Raw, "멀티 옵션 비교 결과");
        String recommendedOption = normalizeOptionCode(
                "AUTO".equals(safeFocus) ? step1Node.path("recommendedOption").asText("GCP_OSS_HYBRID") : safeFocus
        );
        String recommendedTitle = maskCtx.unmask(step1Node.path("recommendedTitle").asText("AI AX 타깃 아키텍처 상세설계"));
        String changeSummary = maskCtx.unmask(step1Node.path("changeSummary").asText(
                parentRevision == null ? "초기 멀티 옵션 비교 및 상세설계 수립" : "사용자 현황·질문 반영 설계 고도화"
        ));
        String executiveSummary = maskCtx.unmask(step1Node.path("executiveSummary").asText(""));
        String optionMatrixJson = unmaskJsonString(step1Node.path("optionMatrix"), maskCtx, "[]");

        trace.add(traceEntry("1단계 완료", "추천 옵션: " + recommendedOption + " / 변경 요약: " + changeSummary));

        // ── Step 2: HLD + LLD 상세설계서 초안 집필 ──
        progressCallback.accept("AUTHORING_DETAILED_DESIGN", 50);
        trace.add(traceEntry("2. 상세설계서(HLD+LLD) 집필", "7개 챕터 상세설계서, Mermaid 3종, FinOps, 보안점검표, ADR 생성"));

        String optionSummaryForStep2 = String.format(
                "최종 선택/추천 옵션: %s\n요약: %s\n옵션 매트릭스: %s",
                recommendedOption,
                maskCtx.mask(executiveSummary),
                maskCtx.mask(optionMatrixJson)
        );
        JsonNode designNode = runDetailedDesignAuthor(fullContext, optionSummaryForStep2, maskedUserPrompt);

        // ── Step 3: 아키텍처 크리틱·자체 검증 ──
        progressCallback.accept("CRITIQUING", 75);
        trace.add(traceEntry("3. 아키텍처 크리틱 검증", "요구사항·망분리·보안·스택 정합성·비용 현실성 교차 검증"));

        String draftSnippet = truncate(designNode.path("detailedDesignMd").asText(""), 30000);
        String criticUserPrompt = "[요구사항 및 제약]\n"
                + PromptSanitizer.wrapUntrustedText("untrusted-engagement-context", fullContext, 20000)
                + "\n\n[사용자 현황·질문]\n"
                + PromptSanitizer.wrapUntrustedText("untrusted-user-prompt", maskedUserPrompt, 12000)
                + "\n\n[생성된 상세설계서 본문]\n"
                + PromptSanitizer.wrapUntrustedText("untrusted-draft-design", draftSnippet, 32000);
        String criticRaw = callGeminiOrThrow(
                STEP3_CRITIC_SYSTEM,
                criticUserPrompt,
                "아키텍처 크리틱 검증"
        );
        JsonNode criticNode = parseJsonOrThrow(criticRaw, "아키텍처 크리틱 리포트");
        int criticScore = criticNode.path("overallScore").asInt(85);
        boolean needsRefinement = criticNode.path("needsRefinement").asBoolean(false) || criticScore < 80;
        String refinementInstructions = criticNode.path("refinementInstructions").asText("");

        trace.add(traceEntry("크리틱 검증 결과", "점수: " + criticScore + "/100, 자동 보완 필요: " + needsRefinement));

        // ── Step 3-b: 보완 루프 (최대 1회 자동 개선, 실패 시 Step 2 초안 안전 폴백) ──
        if (needsRefinement && !refinementInstructions.isBlank()) {
            progressCallback.accept("REFINING", 88);
            trace.add(traceEntry("3-b. 크리틱 피드백 기반 자동 보완 루프", maskCtx.unmask(refinementInstructions)));
            String combinedFeedback = maskedUserPrompt + "\n\n[크리틱 심의 보완 지시사항 — 반드시 반영]\n" + refinementInstructions;
            try {
                designNode = runDetailedDesignAuthor(fullContext, optionSummaryForStep2, combinedFeedback);
                trace.add(traceEntry("보완 완료", "크리틱 지적사항을 반영하여 상세설계서 최종본 확정"));
            } catch (Exception refineError) {
                log.warn("Step 3-b 자동 보완 실패 — 이미 완성된 Step 2 상세설계서 초안으로 폴백합니다: {}", refineError.getMessage());
                trace.add(traceEntry("보완 폴백", "자동 보완 중 오류 발생으로 2단계 상세설계서 초안을 보존하여 확정했습니다."));
            }
        }

        progressCallback.accept("SAVING", 95);

        String detailedDesignMd = maskCtx.unmask(designNode.path("detailedDesignMd").asText(""));
        String mermaidDiagramsJson = unmaskJsonString(designNode.path("mermaidDiagrams"), maskCtx, "[]");
        String finopsJson = unmaskJsonString(designNode.path("finops"), maskCtx, "{}");
        String complianceJson = unmaskJsonString(designNode.path("complianceChecklist"), maskCtx, "[]");
        String criticReportJson = unmaskJsonString(criticNode, maskCtx, "{}");
        List<GeneratedAdr> adrs = extractAdrs(designNode.path("adrs"), maskCtx);

        trace.add(traceEntry("4. 불변 버전 스냅샷 확정", "ADR " + adrs.size() + "건 추출 및 버전 저장 완료"));

        return new AgentDesignResult(
                recommendedTitle,
                recommendedOption,
                changeSummary,
                executiveSummary,
                optionMatrixJson,
                detailedDesignMd,
                mermaidDiagramsJson,
                finopsJson,
                criticReportJson,
                complianceJson,
                writeJsonSafe(trace),
                adrs
        );
    }

    public QaResult answerRevisionQuestion(
            Engagement engagement,
            List<Stakeholder> stakeholders,
            ArchitectureRevision revision,
            String question
    ) {
        return answerRevisionQuestion(engagement, stakeholders, revision, List.of(), null, question);
    }

    public QaResult answerRevisionQuestion(
            Engagement engagement,
            List<Stakeholder> stakeholders,
            ArchitectureRevision revision,
            List<ArchitectureQaLog> recentQaLogs,
            String targetContext,
            String question
    ) {
        PrivacyMaskingHelper.MaskingContext maskCtx = privacyMaskingHelper.buildContext(engagement, stakeholders);
        String contextInfo = String.format("""
                - 고객사: %s / 산업: %s / 과제: %s
                - 망분리: %s / 클라우드 선호: %s
                - 현재 아키텍처 버전: v%d (%s)
                - 추천 옵션: %s
                - 경영진 요약: %s
                - 상세설계서(HLD+LLD):
                %s
                """,
                maskCtx.mask(engagement.getClientName()),
                engagement.getIndustry(),
                maskCtx.mask(engagement.getTitle()),
                engagement.getNetworkPolicy(),
                engagement.getCloudPreference(),
                revision.getVersionNo(),
                maskCtx.mask(nvl(revision.getTitle(), "")),
                nvl(revision.getRecommendedOption(), "미정"),
                maskCtx.mask(nvl(revision.getExecutiveSummary(), "")),
                maskCtx.mask(truncate(nvl(revision.getDetailedDesignMd(), ""), 8000))
        );

        String diagramsContext = maskCtx.mask(truncate(nvl(revision.getMermaidDiagramsJson(), "[]"), 6000));

        StringBuilder historyBuilder = new StringBuilder();
        if (recentQaLogs == null || recentQaLogs.isEmpty()) {
            historyBuilder.append("이전 질의응답 이력 없음");
        } else {
            int turn = 1;
            for (ArchitectureQaLog qa : recentQaLogs) {
                historyBuilder.append(String.format("[대화 %d]\nQ: %s\nA: %s\n영향 요약: %s\n\n",
                        turn++,
                        maskCtx.mask(truncate(nvl(qa.getQuestion(), ""), 600)),
                        maskCtx.mask(truncate(nvl(qa.getAnswer(), ""), 1200)),
                        maskCtx.mask(truncate(nvl(qa.getImpactSummary(), ""), 400))));
            }
        }

        String scopedQuestion = (targetContext != null && !targetContext.isBlank())
                ? "[검토 대상 영역: " + targetContext.trim() + "]\n" + question
                : question;

        String userPrompt = "[과제 및 현재 아키텍처 상세설계서 컨텍스트]\n"
                + PromptSanitizer.wrapUntrustedText("untrusted-architecture-context", contextInfo, 12000)
                + "\n\n[현재 버전 Mermaid 다이어그램 코드]\n"
                + PromptSanitizer.wrapUntrustedJson("untrusted-mermaid-diagrams", diagramsContext, 6500)
                + "\n\n[이전 수정 질의응답 대화 이력 (시간순)]\n"
                + PromptSanitizer.wrapUntrustedText("untrusted-qa-history", historyBuilder.toString(), 8000)
                + "\n\n[FDE 수정 검토 질문 / 추가 현황]\n"
                + PromptSanitizer.wrapUntrustedText("untrusted-user-question", maskCtx.mask(scopedQuestion), 5000);

        String raw = callGeminiOrThrow(QA_SYSTEM_INSTRUCTION, userPrompt, "아키텍처 버전 Q&A");
        JsonNode node = parseJsonOrThrow(raw, "아키텍처 Q&A 응답");
        return new QaResult(
                maskCtx.unmask(node.path("answer").asText("")),
                maskCtx.unmask(node.path("impactSummary").asText(""))
        );
    }

    private JsonNode runDetailedDesignAuthor(String fullContext, String optionSummary, String userFeedback) {
        String step2UserPrompt = "[과제 컨텍스트]\n"
                + PromptSanitizer.wrapUntrustedText("untrusted-engagement-context", fullContext, 20000)
                + "\n\n[선택·추천된 아키텍처 방향 및 옵션 비교 결과]\n"
                + PromptSanitizer.wrapUntrustedText("untrusted-option-summary", optionSummary, 8000)
                + "\n\n[사용자 현황 · 질문 · 보완 피드백]\n"
                + PromptSanitizer.wrapUntrustedText("untrusted-user-feedback", userFeedback, 12000);
        String raw = callGeminiOrThrow(
                STEP2_DESIGN_SYSTEM,
                step2UserPrompt,
                "상세설계서 집필"
        );
        try {
            return parseJsonOrThrow(raw, "상세설계서 JSON");
        } catch (AiApiUnavailableException firstError) {
            // 장문 JSON이 토큰 한도 등으로 중도 절단된 경우 압축 지시로 1회 자동 재시도한다.
            log.warn("상세설계서 JSON 파싱 1차 실패 — 간결 압축 모드로 1회 자동 재시도합니다.");
            String compactPrompt = step2UserPrompt
                    + "\n\n[중요 재시도 지시]\n"
                    + "직전 응답이 JSON 끝부분에서 절단되었습니다. 모든 필수 챕터(1~7)와 Mermaid 3종, finops, complianceChecklist(4건), adrs(3건)를 유지하되 "
                    + "detailedDesignMd를 5,000자 이내의 핵심 표·불릿 위주로 압축하여 반드시 완전하고 유효한 단일 JSON 객체로 닫아 응답하세요.";
            String retryRaw = callGeminiOrThrow(STEP2_DESIGN_SYSTEM, compactPrompt, "상세설계서 집필(압축 재시도)");
            return parseJsonOrThrow(retryRaw, "상세설계서 JSON(재시도)");
        }
    }

    private String callGeminiOrThrow(String systemInstruction, String userPrompt, String stepLabel) {
        String response = geminiApiClient.callForFde(systemInstruction, userPrompt);
        if (response == null || response.isBlank()) {
            throw new AiApiUnavailableException("FDE LLM " + stepLabel + " 응답을 받지 못했습니다.");
        }
        return response;
    }

    private JsonNode parseJsonOrThrow(String raw, String label) {
        try {
            return objectMapper.readTree(raw);
        } catch (Exception strictError) {
            // 장문 마크다운 내 미이스케이프 제어문자·백슬래시·트레일링 콤마 등 경미한 JSON 오류는 관대한 파서로 1차 복구한다.
            try {
                JsonNode recovered = objectMapper.reader()
                        .with(JsonReadFeature.ALLOW_UNESCAPED_CONTROL_CHARS)
                        .with(JsonReadFeature.ALLOW_BACKSLASH_ESCAPING_ANY_CHARACTER)
                        .with(JsonReadFeature.ALLOW_TRAILING_COMMA)
                        .readTree(raw);
                if (recovered != null && (recovered.isObject() || recovered.isArray())) {
                    log.info("{} 표준 파싱 실패 후 관대한 파서로 복구 완료 (len={})", label, raw != null ? raw.length() : 0);
                    return recovered;
                }
            } catch (Exception ignored) {
                // 관대한 파서도 실패하면 원본 오류 로그 출력 후 예외 전달
            }
            int len = raw != null ? raw.length() : 0;
            String head = raw != null ? raw.substring(0, Math.min(200, len)).replaceAll("\\s+", " ") : "(null)";
            String tail = raw != null && len > 200 ? raw.substring(len - 200).replaceAll("\\s+", " ") : "";
            log.error("{} 파싱 실패 (len={}): {} | head=[{}] | tail=[{}]", label, len, strictError.getMessage(), head, tail);
            throw new AiApiUnavailableException(label + "을(를) 해석할 수 없습니다.");
        }
    }

    private List<GeneratedAdr> extractAdrs(JsonNode arr, PrivacyMaskingHelper.MaskingContext maskCtx) {
        List<GeneratedAdr> list = new ArrayList<>();
        if (arr != null && arr.isArray()) {
            for (JsonNode n : arr) {
                String title = maskCtx.unmask(n.path("title").asText("").trim());
                if (title.isBlank()) continue;
                list.add(new GeneratedAdr(
                        title,
                        maskCtx.unmask(n.path("context").asText("")),
                        maskCtx.unmask(n.path("optionsConsidered").asText("")),
                        maskCtx.unmask(n.path("decision").asText("")),
                        maskCtx.unmask(n.path("consequences").asText(""))
                ));
            }
        }
        return list;
    }

    private String buildEngagementContext(
            Engagement engagement,
            List<Stakeholder> stakeholders,
            List<Meeting> meetings,
            List<BusinessProcess> processes,
            List<UseCase> useCases,
            List<Requirement> requirements,
            PrivacyMaskingHelper.MaskingContext maskCtx
    ) {
        StringBuilder sb = new StringBuilder();
        sb.append(String.format("고객사: %s | 산업: %s | 과제명: %s\n",
                maskCtx.mask(engagement.getClientName()), engagement.getIndustry(), maskCtx.mask(engagement.getTitle())));
        sb.append(String.format("목표: %s\n", maskCtx.mask(nvl(engagement.getObjective(), "미입력"))));
        sb.append(String.format("선호 클라우드: %s | 망분리 정책: %s\n\n",
                engagement.getCloudPreference(), engagement.getNetworkPolicy()));

        sb.append("[이해관계자 주요 우려사항]\n");
        for (Stakeholder s : stakeholders) {
            if (s.getKeyConcerns() != null && !s.getKeyConcerns().isBlank()) {
                sb.append(String.format("- %s (%s, 태도:%s): %s\n",
                        maskCtx.mask(s.getName()), nvl(s.getRoleTitle(), ""), s.getStance(), maskCtx.mask(s.getKeyConcerns())));
            }
        }

        sb.append("\n[1단계 미팅 주요 결정·Pain Point]\n");
        meetings.stream().limit(5).forEach(m -> {
            if (m.getAiSummary() != null && !m.getAiSummary().isBlank()) {
                sb.append(String.format("- %s: %s\n", maskCtx.mask(m.getTitle()), maskCtx.mask(m.getAiSummary())));
            }
        });

        sb.append("\n[2단계 As-Is 업무 프로세스 및 레거시 시스템]\n");
        for (BusinessProcess p : processes) {
            sb.append(String.format("- %d) %s | 시스템:%s | 데이터:%s | Pain:%s\n",
                    p.getStepOrder(), maskCtx.mask(p.getName()),
                    maskCtx.mask(nvl(p.getCurrentSystem(), "-")),
                    maskCtx.mask(nvl(p.getDataSources(), "-")),
                    maskCtx.mask(nvl(p.getPainPoints(), "-"))));
        }

        sb.append("\n[2단계 아키텍처 설계 대상 AX 유스케이스]\n");
        List<UseCase> targetUc = useCases.stream().filter(UseCase::isSelectedForArch).toList();
        if (targetUc.isEmpty()) targetUc = useCases;
        for (UseCase u : targetUc) {
            sb.append(String.format("- [%s / %s] %s: %s (기대효과:%s, 데이터준비:%s, 규제리스크:%s)\n",
                    u.getCategory(), u.getPriorityTier(), maskCtx.mask(u.getTitle()),
                    maskCtx.mask(nvl(u.getDescription(), "")),
                    maskCtx.mask(nvl(u.getExpectedEffect(), "")),
                    u.getDataReadiness(), u.getRegulatoryRisk()));
        }

        sb.append("\n[2단계 요구사항 정의서]\n");
        for (Requirement r : requirements) {
            sb.append(String.format("- [%s | %s | %s] %s: %s (수용기준: %s)\n",
                    r.getReqCode(), r.getReqType(), r.getPriority(),
                    maskCtx.mask(r.getTitle()),
                    maskCtx.mask(nvl(r.getDescription(), "")),
                    maskCtx.mask(nvl(r.getAcceptanceCriteria(), ""))));
        }
        return sb.toString();
    }

    private String buildParentContext(ArchitectureRevision parent, PrivacyMaskingHelper.MaskingContext maskCtx) {
        if (parent == null) return "없음 (최초 버전 v1 생성)";
        return String.format(
                "이전 버전 v%d (%s)\n- 기존 추천 옵션: %s\n- 기존 경영진 요약: %s\n- 기존 상세설계서 발췌:\n%s\n- 기존 Mermaid 다이어그램 코드:\n%s",
                parent.getVersionNo(),
                maskCtx.mask(parent.getTitle()),
                nvl(parent.getRecommendedOption(), ""),
                maskCtx.mask(nvl(parent.getExecutiveSummary(), "")),
                maskCtx.mask(truncate(nvl(parent.getDetailedDesignMd(), ""), 5000)),
                maskCtx.mask(truncate(nvl(parent.getMermaidDiagramsJson(), "[]"), 4000))
        );
    }

    private String buildPatternContext(List<ArchitecturePattern> patterns) {
        if (patterns == null || patterns.isEmpty()) return "등록된 패턴 없음";
        StringBuilder sb = new StringBuilder();
        patterns.stream().limit(6).forEach(p -> sb.append(String.format(
                "- [%s / %s] %s: %s (스택: %s)\n",
                p.getStackType(), p.getCategory(), p.getName(), p.getSummary(), nvl(p.getComponentsJson(), "[]")
        )));
        return sb.toString();
    }

    private String unmaskJsonString(JsonNode node, PrivacyMaskingHelper.MaskingContext maskCtx, String fallback) {
        if (node == null || node.isMissingNode() || node.isNull()) return fallback;
        try {
            String raw = objectMapper.writeValueAsString(node);
            return maskCtx.unmask(raw);
        } catch (Exception e) {
            return fallback;
        }
    }

    private Map<String, Object> traceEntry(String step, String detail) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("timestamp", LocalDateTime.now().toString());
        m.put("step", step);
        m.put("detail", detail);
        return m;
    }

    private String writeJsonSafe(Object obj) {
        try {
            return objectMapper.writeValueAsString(obj);
        } catch (Exception e) {
            return "[]";
        }
    }

    private String normalizeOptionCode(String raw) {
        if (raw == null) return "GCP_OSS_HYBRID";
        return switch (raw.trim().toUpperCase()) {
            case "OSS_OPTIMAL", "AWS_NATIVE", "AZURE_NATIVE", "GCP_NATIVE", "GCP_OSS_HYBRID" -> raw.trim().toUpperCase();
            default -> "GCP_OSS_HYBRID";
        };
    }

    private String truncate(String text, int maxLen) {
        if (text == null) return "";
        return text.length() <= maxLen ? text : text.substring(0, maxLen) + "\n...(중략)...";
    }

    private String nvl(String v, String fallback) {
        return v == null || v.isBlank() ? fallback : v;
    }

    public List<Map<String, Object>> parseListMap(String json) {
        if (json == null || json.isBlank()) return Collections.emptyList();
        try {
            return objectMapper.readValue(json, new TypeReference<>() {});
        } catch (Exception e) {
            return Collections.emptyList();
        }
    }
}
