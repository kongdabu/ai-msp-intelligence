package com.aimsp.intelligence.config;

import jakarta.annotation.PostConstruct;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.core.env.Environment;
import org.springframework.lang.NonNull;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.Set;

/**
 * 고객 과제 데이터 및 운영 API 보호 필터.
 * app.api.secret-token이 설정된 경우 공개 화이트리스트를 제외한 /api/** 전체(조회 포함)에 X-API-Token을 요구한다.
 * prod 프로필에서는 API_SECRET_TOKEN 미설정 시 기동을 차단(Fail-Closed)한다.
 */
@Slf4j
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 20)
public class ApiTokenFilter extends OncePerRequestFilter {

    @Value("${app.api.secret-token:}")
    private String secretToken;

    @Autowired(required = false)
    private Environment environment;

    @PostConstruct
    void validateProductionSecurityConfig() {
        if (environment == null) {
            return;
        }
        boolean isProdProfile = Arrays.stream(environment.getActiveProfiles())
                .anyMatch(profile -> "prod".equalsIgnoreCase(profile)
                        || profile.toLowerCase(java.util.Locale.ROOT).startsWith("prod-"));
        if (isProdProfile && (secretToken == null || secretToken.isBlank())) {
            throw new IllegalStateException("운영(prod) 프로필에서는 API_SECRET_TOKEN 환경변수 설정이 필수입니다.");
        }
    }

    // 토큰 없이 접근 허용하는 공개 API 경로
    private static final Set<String> PUBLIC_GET_PATHS = Set.of(
            "/api/admin/auth-status"
    );

    @Override
    protected void doFilterInternal(@NonNull HttpServletRequest request,
                                    @NonNull HttpServletResponse response,
                                    @NonNull FilterChain chain) throws ServletException, IOException {
        String method = request.getMethod();
        String path = request.getRequestURI();

        boolean needsToken = secretToken != null && !secretToken.isBlank()
                && isProtected(method, path);

        if (needsToken) {
            String provided = request.getHeader("X-API-Token");
            if (provided == null || !MessageDigest.isEqual(
                    secretToken.getBytes(StandardCharsets.UTF_8),
                    provided.getBytes(StandardCharsets.UTF_8))) {
                log.warn("API Token 인증 실패: method={} path={} ip={}",
                        method, path, request.getRemoteAddr());
                response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
                response.setContentType("application/json;charset=UTF-8");
                response.getWriter().write("{\"error\":\"Unauthorized\",\"message\":\"인증이 필요합니다.\"}");
                return;
            }
        }

        chain.doFilter(request, response);
    }

    private boolean isProtected(String method, String path) {
        if ("OPTIONS".equalsIgnoreCase(method)) {
            return false;
        }
        if (path == null || !path.startsWith("/api/")) {
            return false;
        }
        if ("GET".equalsIgnoreCase(method) && PUBLIC_GET_PATHS.contains(path)) {
            return false;
        }
        return true;
    }
}
