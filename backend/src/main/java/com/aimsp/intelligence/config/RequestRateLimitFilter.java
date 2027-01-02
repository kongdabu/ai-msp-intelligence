package com.aimsp.intelligence.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.lang.NonNull;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * 비용이 발생하는 수동 AI 실행 API 및 인증 검증 API의 고정 구간 요청 제한 필터.
 * ApiTokenFilter보다 먼저 실행되어 브루트포스 인증 시도도 차단한다.
 */
@Slf4j
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 10)
public class RequestRateLimitFilter extends OncePerRequestFilter {

    private final Map<String, Window> windows = new ConcurrentHashMap<>();

    @Value("${app.api.rate-limit.manual-jobs-per-minute:5}")
    private int manualJobsPerMinute = 5;

    @Value("${app.api.rate-limit.auth-verify-per-minute:10}")
    private int authVerifyPerMinute = 10;

    @Value("${app.api.rate-limit.trust-forwarded-for:false}")
    private boolean trustForwardedFor = false;

    @Override
    protected void doFilterInternal(@NonNull HttpServletRequest request,
                                    @NonNull HttpServletResponse response,
                                    @NonNull FilterChain chain) throws ServletException, IOException {
        int limit = resolveLimit(request);
        if (limit <= 0) {
            chain.doFilter(request, response);
            return;
        }

        String clientIp = extractClientIp(request);
        String key = clientIp + ':' + request.getRequestURI();
        if (!tryAcquire(key, limit)) {
            log.warn("요청 제한 초과: path={} ip={} limit={}/min", request.getRequestURI(), clientIp, limit);
            response.setStatus(429);
            response.setHeader("Retry-After", "60");
            response.setContentType("application/json;charset=UTF-8");
            response.getWriter().write("{\"error\":\"요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.\"}");
            return;
        }
        chain.doFilter(request, response);
    }

    private boolean tryAcquire(String key, int limit) {
        Instant now = Instant.now();
        if (windows.size() > 10_000) {
            windows.entrySet().removeIf(entry -> Duration.between(entry.getValue().startedAt(), now).toSeconds() >= 60);
        }
        Window window = windows.compute(key, (ignored, current) -> {
            if (current == null || Duration.between(current.startedAt(), now).toSeconds() >= 60) {
                return new Window(now, new AtomicInteger(1));
            }
            current.count().incrementAndGet();
            return current;
        });
        return window.count().get() <= Math.max(1, limit);
    }

    private int resolveLimit(HttpServletRequest request) {
        if (!"POST".equalsIgnoreCase(request.getMethod())) return 0;
        String uri = request.getRequestURI();
        if (uri == null) return 0;
        if ("/api/admin/verify-token".equals(uri) || "/api/auth/google".equals(uri)) {
            return Math.max(1, authVerifyPerMinute);
        }
        if (isManualJobRequest(uri)) {
            return Math.max(1, manualJobsPerMinute);
        }
        return 0;
    }

    private boolean isManualJobRequest(String uri) {
        if (uri.startsWith("/api/engagements/")
                && (uri.endsWith("/brief") || uri.endsWith("/analyze") || uri.endsWith("/generate") || uri.endsWith("/qa"))) {
            return true;
        }
        return switch (uri) {
            case "/api/articles/crawl", "/api/insights/generate", "/api/trends/generate",
                    "/api/radar/weekly-briefs/generate", "/api/radar/collect",
                    "/api/strategy-reports/generate" -> true;
            default -> false;
        };
    }

    private String extractClientIp(HttpServletRequest request) {
        // 클라이언트 위조 가능한 X-Forwarded-For 헤더는 명시적으로 허용된 환경에서만 사용한다.
        // 일반 프록시 환경에서는 server.forward-headers-strategy=native(Tomcat RemoteIpValve)로 검증된 remoteAddr을 사용한다.
        if (trustForwardedFor) {
            String forwarded = request.getHeader("X-Forwarded-For");
            if (forwarded != null && !forwarded.isBlank()) {
                return forwarded.split(",", 2)[0].trim();
            }
        }
        return request.getRemoteAddr() != null ? request.getRemoteAddr() : "unknown";
    }

    private record Window(Instant startedAt, AtomicInteger count) {
    }
}
