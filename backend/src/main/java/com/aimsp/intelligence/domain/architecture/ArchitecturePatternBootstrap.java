package com.aimsp.intelligence.domain.architecture;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

import java.util.List;

/**
 * 초기 레퍼런스 아키텍처 패턴 라이브러리(OSS / AWS / Azure / GCP / GCP+OSS)를 자동 시드한다.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class ArchitecturePatternBootstrap implements ApplicationRunner {

    private final ArchitecturePatternRepository patternRepository;

    @Override
    public void run(ApplicationArguments args) {
        if (patternRepository.count() > 0) {
            return;
        }
        List<ArchitecturePattern> seeds = List.of(
                create(
                        "금융·공공 망분리 Sovereign Agentic RAG (오픈소스 최적 조합)",
                        "OSS_OPTIMAL",
                        "AIR_GAPPED_LLM",
                        "물리적 망분리 및 데이터 주권이 필수인 환경에서 vLLM + LangGraph + Qdrant + LiteLLM으로 완전 내재화하는 레퍼런스 패턴",
                        "[\"vLLM / SGLang\",\"LangGraph\",\"Qdrant / pgvector\",\"LiteLLM AI Gateway\",\"Keycloak SSO\",\"Langfuse / OpenTelemetry\",\"Kubernetes / OpenShift\"]",
                        "장점: 외부 API 호출 제로, 종량제 토큰 비용 없음, 완전한 벤더 독립성 / 단점: 초기 GPU 인프라 투자 및 MLOps 운영 역량 필요",
                        """
                        flowchart TD
                          U["현업 사용자 (내부망)"] --> GW["LiteLLM AI Gateway & PII Guardrail"]
                          GW --> AG["LangGraph Agent Orchestrator"]
                          AG --> VDB["Qdrant / pgvector"]
                          AG --> LLM["vLLM Self-Hosted LLM Cluster"]
                          AG --> LEG["내부 레거시 API (코어뱅킹/ECM)"]
                          GW --> OBS["Langfuse & OpenTelemetry 감사로그"]
                        """,
                        "금융, 공공, 국방"
                ),
                create(
                        "GCP + 오픈소스 하이브리드 Enterprise Agent 플랫폼",
                        "GCP_OSS_HYBRID",
                        "AGENTIC_WORKFLOW",
                        "GCP의 매니지드 인프라·데이터(GKE/Cloud Run, Vertex AI Model Garden, Cloud SQL pgvector, BigQuery)와 오픈소스 오케스트레이션·관측성(LangGraph, LiteLLM, Langfuse)을 결합해 생산성과 이식성을 동시에 확보하는 패턴",
                        "[\"GKE Autopilot / Cloud Run\",\"Vertex AI Model Garden (Gemini/OSS)\",\"Cloud SQL (pgvector)\",\"BigQuery\",\"LangGraph\",\"LiteLLM Gateway\",\"Langfuse\",\"VPC Service Controls\"]",
                        "장점: 모델·오케스트레이션 벤더 락인 최소화 + GCP 보안(VPC-SC)·데이터 파이프라인 강점 활용 + 빠른 PoC-to-Prod / 단점: 하이브리드 구성에 따른 게이트웨이·권한 설계 필요",
                        """
                        flowchart TD
                          U["기업 사용자"] --> LB["Cloud Armor & IAP"]
                          LB --> GW["LiteLLM Gateway (Cloud Run)"]
                          GW --> AG["LangGraph Multi-Agent (GKE)"]
                          AG --> VAI["Vertex AI Model Garden (Gemini / Gemma / Claude)"]
                          AG --> SQL["Cloud SQL pgvector + BigQuery"]
                          GW --> OBS["Langfuse + Cloud Logging (WORM)"]
                        """,
                        "금융, 엔터프라이즈, 유통, 제조"
                ),
                create(
                        "AWS 네이티브 금융·엔터프라이즈 Agentic 플랫폼",
                        "AWS_NATIVE",
                        "AGENTIC_WORKFLOW",
                        "기존 AWS 워크로드 보유 고객을 위해 Amazon Bedrock, Guardrails, Knowledge Bases, OpenSearch Serverless, EKS를 PrivateLink로 통합한 패턴",
                        "[\"Amazon Bedrock\",\"Bedrock Guardrails\",\"Bedrock Knowledge Bases\",\"OpenSearch Serverless\",\"Amazon EKS / Lambda\",\"AWS PrivateLink\",\"IAM / KMS / CloudTrail\"]",
                        "장점: AWS 기존 계정·보안·거버넌스와 즉시 통합, 운영 부담 최소화 / 단점: AWS 서비스 종속성 및 고트래픽 시 토큰·OpenSearch 비용 상승",
                        """
                        flowchart TD
                          U["기업 사용자"] --> APIGW["API Gateway (PrivateLink)"]
                          APIGW --> APP["Agent Service (EKS)"]
                          APP --> BG["Bedrock Guardrails (PII 필터)"]
                          BG --> BR["Amazon Bedrock (Claude / Nova)"]
                          APP --> KB["Knowledge Bases + OpenSearch Serverless"]
                          APP --> CT["CloudTrail & CloudWatch 감사"]
                        """,
                        "금융, 통신, 글로벌 엔터프라이즈"
                ),
                create(
                        "Azure 네이티브 엔터프라이즈 AI Foundry 플랫폼",
                        "AZURE_NATIVE",
                        "RAG",
                        "Microsoft 365·Entra ID 기반 대기업·금융사를 위한 Azure AI Foundry, Azure OpenAI, Azure AI Search, Private Endpoint 기반 표준 패턴",
                        "[\"Azure AI Foundry\",\"Azure OpenAI Service\",\"Azure AI Search\",\"Azure Kubernetes Service (AKS)\",\"Microsoft Entra ID\",\"Azure API Management\",\"Azure Private Link\"]",
                        "장점: M365/Entra ID 권한 상속 및 엔터프라이즈 SLA 우수 / 단점: Azure 생태계 락인 및 PTU 예약 비용 검토 필요",
                        """
                        flowchart TD
                          U["임직원 (Entra ID)"] --> APIM["Azure API Management (AI Gateway)"]
                          APIM --> AKS["Orchestrator (AKS)"]
                          AKS --> AOAI["Azure OpenAI (Private Endpoint)"]
                          AKS --> SRCH["Azure AI Search (하이브리드 검색)"]
                          APIM --> MON["Azure Monitor & Sentinel"]
                        """,
                        "금융, 제조, 유통, 대기업"
                ),
                create(
                        "GCP 네이티브 Vertex AI Agent Builder & BigQuery 플랫폼",
                        "GCP_NATIVE",
                        "DOC_PROCESSING",
                        "대규모 정형/비정형 문서 처리와 데이터 분석 결합 과제에서 Document AI, Vertex AI Agent Builder, AlloyDB/Vector Search를 완전 매니지드로 구성한 패턴",
                        "[\"Vertex AI Agent Builder\",\"Gemini Enterprise API\",\"Document AI\",\"AlloyDB / Vector Search\",\"BigQuery\",\"Cloud Run\",\"VPC Service Controls\"]",
                        "장점: 멀티모달 문서 처리·데이터 웨어하우스(BigQuery) 연계 최상, 초단기 구축 가능 / 단점: GCP 네이티브 서비스 의존",
                        """
                        flowchart TD
                          U["사용자"] --> CR["Cloud Run Web/API"]
                          CR --> DAI["Document AI (PDF/표 파싱)"]
                          CR --> VAB["Vertex AI Agent Builder (Gemini)"]
                          VAB --> VS["AlloyDB / Vector Search + BigQuery"]
                          CR --> VPCSC["VPC Service Controls & Cloud Audit Logs"]
                        """,
                        "금융, 공공, 유통, 헬스케어"
                )
        );
        patternRepository.saveAll(seeds);
        log.info("레퍼런스 아키텍처 패턴 {}건 초기 시드 완료", seeds.size());
    }

    private ArchitecturePattern create(String name, String stackType, String category, String summary,
                                       String componentsJson, String prosCons, String mermaid, String industries) {
        ArchitecturePattern p = new ArchitecturePattern();
        p.setName(name);
        p.setStackType(stackType);
        p.setCategory(category);
        p.setSummary(summary);
        p.setComponentsJson(componentsJson);
        p.setProsCons(prosCons);
        p.setMermaidTemplate(mermaid.trim());
        p.setSuitableIndustries(industries);
        return p;
    }
}
