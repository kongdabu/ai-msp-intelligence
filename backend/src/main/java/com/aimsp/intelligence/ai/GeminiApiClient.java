package com.aimsp.intelligence.ai;

import com.aimsp.intelligence.config.AppConfig;
import com.aimsp.intelligence.exception.AiApiUnavailableException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import okhttp3.*;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.util.EnumMap;
import java.util.Map;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicLong;
import java.util.regex.Pattern;

/**
 * 도메인별 외부 LLM 라우팅 클라이언트.
 * - FDE Workbench (callForFde): 기본 OpenRouter (deepseek/deepseek-v4.1-flash-1214)
 * - 시장 인텔리전스 (call / callForIntelligence): 기본 Google Gemini API (gemini-3.5-flash-lite)
 * 각 제공자별로 독립된 Rate Limit·공용 쿨다운 상태를 관리하면서 인터럽트·예외 계약을 일관되게 보존한다.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class GeminiApiClient {

    public enum Provider {
        OPENROUTER("OpenRouter"),
        GEMINI("Gemini");

        private final String label;

        Provider(String label) {
            this.label = label;
        }

        public String label() {
            return label;
        }

        public static Provider fromConfig(String raw, Provider defaultProvider) {
            if (raw == null || raw.isBlank()) {
                return defaultProvider;
            }
            if ("openrouter".equalsIgnoreCase(raw.trim())) {
                return OPENROUTER;
            }
            if ("gemini".equalsIgnoreCase(raw.trim())) {
                return GEMINI;
            }
            return defaultProvider;
        }
    }

    private static final class ProviderRateState {
        private final AtomicLong lastCallTime = new AtomicLong(0);
        private final AtomicLong cooldownUntil = new AtomicLong(0);

        synchronized void waitForPermit(String providerLabel, long rateLimitMs) throws InterruptedException {
            long now = System.currentTimeMillis();
            long rateLimitAt = lastCallTime.get() + Math.max(0L, rateLimitMs);
            long permittedAt = Math.max(rateLimitAt, cooldownUntil.get());
            if (now < permittedAt) {
                long waitMs = permittedAt - now;
                log.info("{} API 공용 대기 적용: {}ms", providerLabel, waitMs);
                Thread.sleep(waitMs);
            }
            lastCallTime.set(System.currentTimeMillis());
        }

        void extendCooldown(long delayMs, long rateLimitMs) {
            long nextAllowedAt = System.currentTimeMillis() + Math.max(delayMs, Math.max(0L, rateLimitMs));
            cooldownUntil.accumulateAndGet(nextAllowedAt, Math::max);
        }
    }

    private final AppConfig appConfig;
    private final ObjectMapper objectMapper;

    private static final MediaType JSON = MediaType.get("application/json; charset=utf-8");
    // 429·503은 즉시 재시도하지 않고 공용 대기열의 다음 실행으로 넘긴다.
    private static final int MAX_RETRIES = 1;
    private static final long DEFAULT_RETRY_DELAY_MS = 30000; // 30초
    private static final Pattern THINK_BLOCK_PATTERN = Pattern.compile("(?is)<think>.*?</think>");
    private static final Pattern CODE_FENCE_START = Pattern.compile("^```(?:json)?\\s*\\r?\\n?", Pattern.CASE_INSENSITIVE);
    private static final Pattern CODE_FENCE_END = Pattern.compile("\\r?\\n?```\\s*$");

    private final Map<Provider, ProviderRateState> rateStates = createRateStates();

    private final OkHttpClient client = new OkHttpClient.Builder()
            .connectTimeout(30, TimeUnit.SECONDS)
            .readTimeout(600, TimeUnit.SECONDS)
            .writeTimeout(30, TimeUnit.SECONDS)
            .build();

    private static Map<Provider, ProviderRateState> createRateStates() {
        Map<Provider, ProviderRateState> map = new EnumMap<>(Provider.class);
        for (Provider p : Provider.values()) {
            map.put(p, new ProviderRateState());
        }
        return map;
    }

    public Provider resolveFdeProvider() {
        return Provider.fromConfig(appConfig.getFdeLlmProvider(), Provider.OPENROUTER);
    }

    public Provider resolveIntelligenceProvider() {
        return Provider.fromConfig(appConfig.getIntelligenceLlmProvider(), Provider.GEMINI);
    }

    /**
     * 시장 인텔리전스 기본 제공자(Gemini) 헬스체크 (토큰 소비 없음).
     */
    public boolean isAvailable() {
        return isAvailable(resolveIntelligenceProvider());
    }

    /**
     * 지정 LLM 제공자 헬스체크 (토큰 소비 없음).
     */
    public boolean isAvailable(Provider provider) {
        boolean openRouter = provider == Provider.OPENROUTER;
        String apiKey = openRouter ? appConfig.getOpenRouterApiKey() : appConfig.getGeminiApiKey();
        if (apiKey == null || apiKey.isBlank()) {
            log.warn("{} API 키가 설정되지 않았습니다.", provider.label());
            return false;
        }

        Request request = openRouter
                ? new Request.Builder()
                        .url(appConfig.getOpenRouterKeyCheckUrl())
                        .header("Authorization", "Bearer " + apiKey)
                        .get()
                        .build()
                : new Request.Builder()
                        .url(appConfig.getGeminiApiUrl() + "/" + appConfig.getGeminiModel())
                        .header("x-goog-api-key", apiKey)
                        .get()
                        .build();

        try (Response response = client.newCall(request).execute()) {
            boolean ok = response.isSuccessful();
            log.info("{} API 헬스체크: {} (HTTP {})", provider.label(), ok ? "정상" : "비정상", response.code());
            return ok;
        } catch (Exception e) {
            log.error("{} API 헬스체크 실패: {}", provider.label(), maskKey(e.getMessage()));
            return false;
        }
    }

    /**
     * 시장 인텔리전스용 기본 호출 (단일 프롬프트 호환용).
     */
    public String call(String prompt) {
        return callForIntelligence(null, prompt);
    }

    /**
     * 시장 인텔리전스용 호출 (기본: Google Gemini API).
     */
    public String call(String systemInstruction, String userPrompt) {
        return callForIntelligence(systemInstruction, userPrompt);
    }

    /**
     * 시장 인텔리전스(기사 요약·Radar·인사이트·트렌드·데일리 브리핑)용 호출.
     */
    public String callForIntelligence(String systemInstruction, String userPrompt) {
        return callWithProvider(resolveIntelligenceProvider(), systemInstruction, userPrompt);
    }

    /**
     * FDE Workbench(미팅 브리프·메모 분석·유스케이스·요구사항·아키텍처 상세설계/Q&A)용 호출.
     */
    public String callForFde(String systemInstruction, String userPrompt) {
        return callWithProvider(resolveFdeProvider(), systemInstruction, userPrompt);
    }

    public String callWithProvider(Provider provider, String systemInstruction, String userPrompt) {
        boolean openRouter = provider == Provider.OPENROUTER;
        String apiKey = openRouter ? appConfig.getOpenRouterApiKey() : appConfig.getGeminiApiKey();
        if (apiKey == null || apiKey.isBlank()) {
            log.error("{} API 키가 설정되지 않아 호출을 중단합니다.", provider.label());
            throw new AiApiUnavailableException(provider.label() + " API 키가 설정되지 않았습니다.");
        }

        String requestBody = buildRequestBody(provider, systemInstruction, userPrompt);
        if (requestBody == null) return null;

        String apiUrl = openRouter
                ? appConfig.getOpenRouterApiUrl()
                : appConfig.getGeminiApiUrl() + "/" + appConfig.getGeminiModel() + ":generateContent";
        long rateLimitMs = openRouter ? appConfig.getOpenRouterRateLimitMs() : appConfig.getRateLimitMs();
        ProviderRateState rateState = rateStates.get(provider);

        for (int attempt = 1; attempt <= MAX_RETRIES; attempt++) {
            try {
                rateState.waitForPermit(provider.label(), rateLimitMs);
                Request.Builder requestBuilder = new Request.Builder()
                        .url(apiUrl)
                        .post(RequestBody.create(requestBody, JSON))
                        .header("Content-Type", "application/json");

                if (openRouter) {
                    requestBuilder.header("Authorization", "Bearer " + apiKey);
                    if (appConfig.getOpenRouterReferer() != null && !appConfig.getOpenRouterReferer().isBlank()) {
                        requestBuilder.header("HTTP-Referer", appConfig.getOpenRouterReferer());
                    }
                    if (appConfig.getOpenRouterAppTitle() != null && !appConfig.getOpenRouterAppTitle().isBlank()) {
                        requestBuilder.header("X-Title", appConfig.getOpenRouterAppTitle());
                    }
                } else {
                    requestBuilder.header("x-goog-api-key", apiKey);
                }

                try (Response response = client.newCall(requestBuilder.build()).execute()) {
                    if (response.code() == 429) {
                        long retryDelayMs = parseRetryDelay(response);
                        log.warn("{} API Rate Limit(429) - {}ms 후 재시도 ({}/{})",
                                provider.label(), retryDelayMs, attempt, MAX_RETRIES);
                        rateState.extendCooldown(retryDelayMs, rateLimitMs);
                        if (attempt < MAX_RETRIES) {
                            continue;
                        }
                        throw new AiApiUnavailableException();
                    }
                    if (response.code() == 503) {
                        long waitMs = 30000L * attempt; // 지수 백오프: 1차 30초, 2차 60초, 3차 90초
                        log.warn("{} API 일시적 과부하(503) - {}초 후 재시도 ({}/{})",
                                provider.label(), waitMs / 1000, attempt, MAX_RETRIES);
                        rateState.extendCooldown(waitMs, rateLimitMs);
                        if (attempt < MAX_RETRIES) continue;
                        throw new AiApiUnavailableException();
                    }
                    if (response.code() >= 500) {
                        log.error("{} API 서버 오류 (HTTP {}): 작업 중단", provider.label(), response.code());
                        throw new AiApiUnavailableException();
                    }
                    if (!response.isSuccessful()) {
                        String errBody = response.body() != null ? response.body().string() : "(no body)";
                        log.error("{} API 오류: {} {} | body: {}",
                                provider.label(), response.code(), response.message(), maskKey(errBody));
                        return null;
                    }
                    String responseBody = response.body() != null ? response.body().string() : null;
                    if (responseBody == null) return null;

                    String rawText = openRouter
                            ? extractOpenRouterText(responseBody)
                            : extractGeminiText(responseBody);
                    return normalizeJsonResponse(rawText);
                }
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                log.warn("{} API 호출 중단 - 재시도하지 않음 (스레드 인터럽트)", provider.label());
                return null;
            } catch (IOException e) {
                if (Thread.currentThread().isInterrupted()
                        || (e.getMessage() != null && e.getMessage().toLowerCase().contains("interrupted"))) {
                    Thread.currentThread().interrupt();
                    log.warn("{} API 호출 중단 - 요청 스레드가 인터럽트됨: {}", provider.label(), maskKey(e.getMessage()));
                    return null;
                }
                log.error("{} API 호출 실패: {}", provider.label(), maskKey(e.getMessage()));
                return null;
            }
        }
        return null;
    }

    String buildRequestBody(Provider provider, String systemInstruction, String userPrompt) {
        return provider == Provider.OPENROUTER
                ? buildOpenRouterRequestBody(systemInstruction, userPrompt)
                : buildGeminiRequestBody(systemInstruction, userPrompt);
    }

    private String buildOpenRouterRequestBody(String systemInstruction, String userPrompt) {
        try {
            ObjectNode root = objectMapper.createObjectNode();
            root.put("model", appConfig.getOpenRouterModel());

            ArrayNode messages = objectMapper.createArrayNode();
            if (systemInstruction != null && !systemInstruction.isBlank()) {
                messages.add(objectMapper.createObjectNode()
                        .put("role", "system")
                        .put("content", systemInstruction));
            }
            messages.add(objectMapper.createObjectNode()
                    .put("role", "user")
                    .put("content", userPrompt != null ? userPrompt : ""));
            root.set("messages", messages);

            root.put("max_tokens", appConfig.getOpenRouterMaxTokens());
            root.set("response_format", objectMapper.createObjectNode().put("type", "json_object"));
            String effort = appConfig.getOpenRouterReasoningEffort();
            if (effort != null && !effort.isBlank()) {
                ObjectNode reasoning = objectMapper.createObjectNode();
                reasoning.put("effort", effort.trim().toLowerCase(java.util.Locale.ROOT));
                reasoning.put("exclude", true);
                root.set("reasoning", reasoning);
            }
            return objectMapper.writeValueAsString(root);
        } catch (IOException e) {
            log.error("OpenRouter 요청 바디 생성 실패: {}", e.getMessage());
            return null;
        }
    }

    private String buildGeminiRequestBody(String systemInstruction, String userPrompt) {
        try {
            ObjectNode root = objectMapper.createObjectNode();
            if (systemInstruction != null && !systemInstruction.isBlank()) {
                ObjectNode sysInstructionNode = objectMapper.createObjectNode();
                sysInstructionNode.set("parts", objectMapper.createArrayNode()
                        .add(objectMapper.createObjectNode().put("text", systemInstruction)));
                root.set("systemInstruction", sysInstructionNode);
            }
            root.set("contents", objectMapper.createArrayNode()
                    .add(objectMapper.createObjectNode()
                            .put("role", "user")
                            .set("parts", objectMapper.createArrayNode()
                                    .add(objectMapper.createObjectNode()
                                            .put("text", userPrompt != null ? userPrompt : "")))));

            ObjectNode generationConfig = objectMapper.createObjectNode();
            generationConfig.put("maxOutputTokens", appConfig.getMaxTokens());
            generationConfig.put("responseMimeType", "application/json");
            root.set("generationConfig", generationConfig);
            return objectMapper.writeValueAsString(root);
        } catch (IOException e) {
            log.error("Gemini 요청 바디 생성 실패: {}", e.getMessage());
            return null;
        }
    }

    String extractOpenRouterText(String responseBody) throws IOException {
        JsonNode jsonNode = objectMapper.readTree(responseBody);
        JsonNode choices = jsonNode.path("choices");
        if (choices.isMissingNode() || !choices.isArray() || choices.isEmpty()) {
            log.error("OpenRouter API가 빈 choices를 반환했습니다.");
            return null;
        }
        JsonNode firstChoice = choices.get(0);
        String finishReason = firstChoice.path("finish_reason").asText("");
        if ("length".equalsIgnoreCase(finishReason)) {
            JsonNode usage = jsonNode.path("usage");
            log.warn("OpenRouter 응답이 max_tokens({}) 한도에 도달해 절단되었습니다 (finish_reason=length, completion_tokens={}, prompt_tokens={}).",
                    appConfig.getOpenRouterMaxTokens(),
                    usage.path("completion_tokens").asInt(-1),
                    usage.path("prompt_tokens").asInt(-1));
        }

        JsonNode message = firstChoice.path("message");
        JsonNode contentNode = message.path("content");
        if (contentNode.isMissingNode() || contentNode.isNull()) {
            log.warn("OpenRouter message.content가 비어 있습니다 (finish_reason={}).", finishReason);
            return null;
        }
        if (contentNode.isTextual()) {
            return contentNode.asText();
        }
        if (contentNode.isArray()) {
            StringBuilder sb = new StringBuilder();
            for (JsonNode part : contentNode) {
                if (part.has("text")) {
                    sb.append(part.path("text").asText());
                }
            }
            return sb.toString();
        }
        return contentNode.asText();
    }

    private String extractGeminiText(String responseBody) throws IOException {
        JsonNode jsonNode = objectMapper.readTree(responseBody);
        JsonNode candidates = jsonNode.path("candidates");
        if (candidates.isMissingNode() || !candidates.isArray() || candidates.isEmpty()) {
            log.error("Gemini API가 빈 후보군(candidates)을 반환했습니다. (검열 또는 모델 오류 의심)");
            return null;
        }
        JsonNode candidate = candidates.get(0);
        if (candidate == null) return null;

        JsonNode parts = candidate.path("content").path("parts");
        if (parts.isMissingNode() || !parts.isArray() || parts.isEmpty()) {
            return null;
        }
        JsonNode part = parts.get(0);
        if (part == null) return null;

        return part.path("text").asText();
    }

    /**
     * DeepSeek 등 일부 모델이 JSON 외곽에 <think> 태그, ```json 코드 펜스,
     * 또는 앞뒤 설명 문구를 포함하는 경우 순수 JSON 본문만 안전하게 추출한다.
     */
    static String normalizeJsonResponse(String rawText) {
        if (rawText == null) return null;
        String cleaned = THINK_BLOCK_PATTERN.matcher(rawText).replaceAll("").trim();
        // 닫히지 않은 선행 <think> 태그가 남아 있고 뒤에 JSON이 이어지면 <think> 구간 제거
        int openThink = cleaned.toLowerCase(java.util.Locale.ROOT).indexOf("<think>");
        if (openThink >= 0) {
            int firstBraceAfterThink = cleaned.indexOf('{', openThink);
            if (firstBraceAfterThink > openThink) {
                cleaned = cleaned.substring(firstBraceAfterThink).trim();
            }
        }
        cleaned = CODE_FENCE_START.matcher(cleaned).replaceFirst("");
        cleaned = CODE_FENCE_END.matcher(cleaned).replaceFirst("").trim();

        // 앞뒤 설명 문구가 섞여 있으면 가장 바깥쪽 JSON 객체/배열 구간을 추출한다.
        if (!cleaned.startsWith("{") && !cleaned.startsWith("[")) {
            int objStart = cleaned.indexOf('{');
            int arrStart = cleaned.indexOf('[');
            int start = (objStart >= 0 && (arrStart < 0 || objStart < arrStart)) ? objStart : arrStart;
            if (start >= 0) {
                char closeChar = cleaned.charAt(start) == '{' ? '}' : ']';
                int end = cleaned.lastIndexOf(closeChar);
                if (end > start) {
                    return cleaned.substring(start, end + 1).trim();
                }
            }
        } else {
            char closeChar = cleaned.charAt(0) == '{' ? '}' : ']';
            int end = cleaned.lastIndexOf(closeChar);
            if (end > 0 && end < cleaned.length() - 1) {
                return cleaned.substring(0, end + 1).trim();
            }
        }
        return cleaned;
    }

    private static String maskKey(String msg) {
        if (msg == null) return "(null)";
        return msg
                .replaceAll("key=[^&\\s\"]+", "key=***")
                .replaceAll("Bearer\\s+[A-Za-z0-9._-]+", "Bearer ***");
    }

    private long parseRetryDelay(Response response) {
        String retryAfterHeader = response.header("Retry-After");
        if (retryAfterHeader != null && !retryAfterHeader.isBlank()) {
            try {
                return Long.parseLong(retryAfterHeader.trim()) * 1000L;
            } catch (NumberFormatException ignored) {
            }
        }
        try {
            String body = response.body() != null ? response.body().string() : null;
            if (body == null) return DEFAULT_RETRY_DELAY_MS;
            JsonNode root = objectMapper.readTree(body);
            for (JsonNode detail : root.path("error").path("details")) {
                JsonNode retryDelay = detail.path("retryDelay");
                if (!retryDelay.isMissingNode()) {
                    String delayStr = retryDelay.asText().replace("s", "").trim();
                    return Long.parseLong(delayStr) * 1000L;
                }
            }
        } catch (Exception ignored) {
        }
        return DEFAULT_RETRY_DELAY_MS;
    }
}
