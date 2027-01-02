package com.aimsp.intelligence.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;

import org.springframework.lang.NonNull;

@Configuration
public class AppConfig {

    @Value("${app.llm.fde-provider:openrouter}")
    private String fdeLlmProvider = "openrouter";

    @Value("${app.llm.intelligence-provider:gemini}")
    private String intelligenceLlmProvider = "gemini";

    @Value("${app.llm.openrouter.api-key:}")
    private String openRouterApiKey = "";

    @Value("${app.llm.openrouter.api-url:https://openrouter.ai/api/v1/chat/completions}")
    private String openRouterApiUrl = "https://openrouter.ai/api/v1/chat/completions";

    @Value("${app.llm.openrouter.key-check-url:https://openrouter.ai/api/v1/key}")
    private String openRouterKeyCheckUrl = "https://openrouter.ai/api/v1/key";

    @Value("${app.llm.openrouter.model:deepseek/deepseek-v4.1-flash-1214}")
    private String openRouterModel = "deepseek/deepseek-v4.1-flash-1214";

    @Value("${app.llm.openrouter.max-tokens:65536}")
    private int openRouterMaxTokens = 65536;

    @Value("${app.llm.openrouter.reasoning-effort:low}")
    private String openRouterReasoningEffort = "low";

    @Value("${app.llm.openrouter.rate-limit-ms:2000}")
    private long openRouterRateLimitMs = 2000;

    @Value("${app.llm.openrouter.referer:https://ai-msp-intelligence.vercel.app}")
    private String openRouterReferer = "https://ai-msp-intelligence.vercel.app";

    @Value("${app.llm.openrouter.app-title:AI MSP Intelligence}")
    private String openRouterAppTitle = "AI MSP Intelligence";

    @Value("${app.gemini.api-key:}")
    private String geminiApiKey = "";

    @Value("${app.gemini.api-url:https://generativelanguage.googleapis.com/v1beta/models}")
    private String geminiApiUrl = "https://generativelanguage.googleapis.com/v1beta/models";

    @Value("${app.gemini.model:gemini-3.5-flash-lite}")
    private String geminiModel = "gemini-3.5-flash-lite";

    @Value("${app.gemini.max-tokens:4096}")
    private int maxTokens = 4096;

    @Value("${app.gemini.rate-limit-ms:10000}")
    private long rateLimitMs = 10000;

    @Value("${app.gemini.article-analysis-per-run:5}")
    private int articleAnalysisPerRun = 5;

    @Value("${app.gemini.radar-analysis-per-run:3}")
    private int radarAnalysisPerRun = 3;

    @Value("${app.crawl.official-site.enabled:true}")
    private boolean officialSiteCrawlEnabled = true;

    @Value("${app.crawl.official-site.max-age-days:180}")
    private int officialSiteMaxAgeDays = 180;

    @Value("${app.crawl.official-site.minimum-relevance-score:65}")
    private int officialSiteMinimumRelevanceScore = 65;

    @Value("${app.crawl.official-site.request-delay-ms:1000}")
    private long officialSiteRequestDelayMs = 1000;

    @Value("${app.crawl.official-site.max-candidates-per-source:50}")
    private int officialSiteMaxCandidatesPerSource = 50;

    @Value("${app.cors.allowed-origins:http://localhost:3000,http://localhost:80,http://frontend:80}")
    private String corsAllowedOrigins = "http://localhost:3000,http://localhost:80,http://frontend:80";

    public String getFdeLlmProvider()          { return fdeLlmProvider; }
    public String getIntelligenceLlmProvider() { return intelligenceLlmProvider; }
    public String getOpenRouterApiKey()        { return openRouterApiKey; }
    public String getOpenRouterApiUrl()        { return openRouterApiUrl; }
    public String getOpenRouterKeyCheckUrl()   { return openRouterKeyCheckUrl; }
    public String getOpenRouterModel()         { return openRouterModel; }
    public int    getOpenRouterMaxTokens()     { return openRouterMaxTokens; }
    public String getOpenRouterReasoningEffort() { return openRouterReasoningEffort; }
    public long   getOpenRouterRateLimitMs()   { return openRouterRateLimitMs; }
    public String getOpenRouterReferer()       { return openRouterReferer; }
    public String getOpenRouterAppTitle()      { return openRouterAppTitle; }
    public String getGeminiApiKey()            { return geminiApiKey; }
    public String getGeminiApiUrl()            { return geminiApiUrl; }
    public String getGeminiModel()             { return geminiModel; }
    public int    getMaxTokens()               { return maxTokens; }
    public long   getRateLimitMs()             { return rateLimitMs; }
    public int getArticleAnalysisPerRun() { return Math.min(30, Math.max(1, articleAnalysisPerRun)); }
    public int getRadarAnalysisPerRun() { return Math.min(10, Math.max(1, radarAnalysisPerRun)); }
    public boolean isOfficialSiteCrawlEnabled() { return officialSiteCrawlEnabled; }
    public int getOfficialSiteMaxAgeDays() { return Math.max(1, officialSiteMaxAgeDays); }
    public int getOfficialSiteMinimumRelevanceScore() {
        return Math.min(100, Math.max(0, officialSiteMinimumRelevanceScore));
    }
    public long getOfficialSiteRequestDelayMs() { return Math.max(0, officialSiteRequestDelayMs); }
    public int getOfficialSiteMaxCandidatesPerSource() { return Math.min(200, Math.max(1, officialSiteMaxCandidatesPerSource)); }
    @SuppressWarnings("null")
    public @NonNull String[] getCorsAllowedOrigins() {
        if (corsAllowedOrigins == null || corsAllowedOrigins.isBlank()) {
            return new String[0];
        }
        return java.util.Arrays.stream(corsAllowedOrigins.split(","))
                .map(String::trim)
                .filter(origin -> !origin.isEmpty())
                .toArray(String[]::new);
    }
}
