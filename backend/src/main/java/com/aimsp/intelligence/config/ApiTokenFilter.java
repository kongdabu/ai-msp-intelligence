package com.aimsp.intelligence.config;

import com.aimsp.intelligence.domain.auth.AllowedUser;
import com.aimsp.intelligence.domain.auth.AllowedUserRepository;
import com.aimsp.intelligence.domain.auth.AuthPrincipal;
import com.aimsp.intelligence.domain.auth.SessionTokenService;
import jakarta.annotation.PostConstruct;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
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
import java.util.Locale;
import java.util.Optional;
import java.util.Set;

/**
 * 고객 과제 데이터 및 운영 API 통합 인증·인가 필터.
 * - 브라우저: Google OAuth 로그인으로 발급된 HttpOnly 세션 쿠키(AIMSP_SESSION) + DB 허가 사용자 활성 상태 검증
 * - MCP/자동화 클라이언트: X-API-Token 헤더 상수 시간 검증
 * - prod 프로필에서는 인증 설정 누락 시 기동을 차단(Fail-Closed)한다.
 */
@Slf4j
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 20)
public class ApiTokenFilter extends OncePerRequestFilter {

    @Value("${app.api.secret-token:}")
    private String secretToken;

    @Value("${app.auth.google-client-id:}")
    private String googleClientId;

    @Autowired(required = false)
    private Environment environment;

    @Autowired(required = false)
    private SessionTokenService sessionTokenService;

    // 서블릿 필터 초기화(TomcatStarter) 시점에 JPA EntityManagerFactory가 Flyway보다 먼저 조기 로딩되지 않도록 지연 조회한다.
    @Autowired(required = false)
    private ObjectProvider<AllowedUserRepository> allowedUserRepositoryProvider;

    // 단위 테스트에서 리플렉션 직접 주입 호환을 유지하기 위한 폴백 필드.
    private AllowedUserRepository allowedUserRepository;

    private static final Set<String> PUBLIC_GET_PATHS = Set.of(
            "/api/admin/auth-status",
            "/api/auth/status"
    );

    private static final Set<String> PUBLIC_POST_PATHS = Set.of(
            "/api/auth/google",
            "/api/auth/logout"
    );

    @PostConstruct
    void validateProductionSecurityConfig() {
        if (environment == null) {
            return;
        }
        boolean isProdProfile = Arrays.stream(environment.getActiveProfiles())
                .anyMatch(profile -> "prod".equalsIgnoreCase(profile)
                        || profile.toLowerCase(Locale.ROOT).startsWith("prod-"));
        if (isProdProfile && !isApiTokenConfigured() && !isGoogleOAuthConfigured()) {
            throw new IllegalStateException("운영(prod) 프로필에서는 API_SECRET_TOKEN 또는 GOOGLE_CLIENT_ID 설정이 필수입니다.");
        }
        if (isProdProfile && !isApiTokenConfigured()) {
            throw new IllegalStateException("운영(prod) 프로필에서는 API_SECRET_TOKEN 환경변수 설정이 필수입니다.");
        }
    }

    @Override
    protected void doFilterInternal(@NonNull HttpServletRequest request,
                                    @NonNull HttpServletResponse response,
                                    @NonNull FilterChain chain) throws ServletException, IOException {
        String method = request.getMethod();
        String path = request.getRequestURI();

        // 인증 설정이 전혀 없는 로컬 개발 환경에서는 가상 로컬 관리자 주체를 부여한다.
        if (!isAuthEnabled()) {
            request.setAttribute(AuthPrincipal.REQUEST_ATTR, new AuthPrincipal(
                    "local-dev@localhost", "로컬 개발자", AllowedUser.ROLE_ADMIN, null, AuthPrincipal.AUTH_TYPE_LOCAL_DEV
            ));
            chain.doFilter(request, response);
            return;
        }

        // 공개 엔드포인트에서도 세션 쿠키가 있으면 주체를 미리 해석해 /api/auth/status에서 활용할 수 있게 한다.
        Optional<AuthPrincipal> principal = authenticateRequest(request);
        principal.ifPresent(p -> request.setAttribute(AuthPrincipal.REQUEST_ATTR, p));

        if (!isProtected(method, path)) {
            chain.doFilter(request, response);
            return;
        }

        if (principal.isEmpty()) {
            log.warn("API 인증 실패: method={} path={} ip={}", method, path, request.getRemoteAddr());
            writeError(response, HttpServletResponse.SC_UNAUTHORIZED, "Unauthorized", "인증이 필요합니다.");
            return;
        }

        if (requiresAdminRole(method, path) && !principal.get().isAdmin()) {
            log.warn("관리자 권한 부족: email={} method={} path={}", principal.get().email(), method, path);
            writeError(response, HttpServletResponse.SC_FORBIDDEN, "Forbidden", "관리자(ADMIN) 권한이 필요합니다.");
            return;
        }

        chain.doFilter(request, response);
    }

    private Optional<AuthPrincipal> authenticateRequest(HttpServletRequest request) {
        // 1) 서비스/MCP 연동용 X-API-Token 헤더 검증
        String providedToken = request.getHeader("X-API-Token");
        if (providedToken != null && isApiTokenConfigured()
                && MessageDigest.isEqual(
                        secretToken.getBytes(StandardCharsets.UTF_8),
                        providedToken.getBytes(StandardCharsets.UTF_8))) {
            return Optional.of(new AuthPrincipal(
                    "service-token@internal", "API Service Token", AllowedUser.ROLE_ADMIN, null, AuthPrincipal.AUTH_TYPE_API_TOKEN
            ));
        }

        // 2) 브라우저용 HttpOnly 세션 쿠키 + DB 허가 사용자 활성 여부 확인
        AllowedUserRepository userRepo = resolveAllowedUserRepository();
        if (sessionTokenService != null && userRepo != null) {
            Optional<String> cookieToken = sessionTokenService.extractCookieToken(request);
            if (cookieToken.isPresent()) {
                Optional<SessionTokenService.SessionClaims> claims = sessionTokenService.verifyToken(cookieToken.get());
                if (claims.isPresent()) {
                    Optional<AllowedUser> userOpt = userRepo.findByEmailIgnoreCase(claims.get().email());
                    if (userOpt.isPresent() && userOpt.get().isEnabled()) {
                        AllowedUser user = userOpt.get();
                        return Optional.of(new AuthPrincipal(
                                user.getEmail(), user.getName(), user.getRole(), user.getPictureUrl(), AuthPrincipal.AUTH_TYPE_SESSION
                        ));
                    }
                }
            }
        }
        return Optional.empty();
    }

    private AllowedUserRepository resolveAllowedUserRepository() {
        if (allowedUserRepository != null) {
            return allowedUserRepository;
        }
        return allowedUserRepositoryProvider != null ? allowedUserRepositoryProvider.getIfAvailable() : null;
    }

    private boolean isAuthEnabled() {
        return isApiTokenConfigured() || isGoogleOAuthConfigured();
    }

    private boolean isApiTokenConfigured() {
        return secretToken != null && !secretToken.isBlank();
    }

    private boolean isGoogleOAuthConfigured() {
        return googleClientId != null && !googleClientId.isBlank();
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
        if ("POST".equalsIgnoreCase(method) && PUBLIC_POST_PATHS.contains(path)) {
            return false;
        }
        return true;
    }

    private boolean requiresAdminRole(String method, String path) {
        if (path == null) {
            return false;
        }
        if (path.equals("/api/admin/users") || path.startsWith("/api/admin/users/")) {
            return true;
        }
        return "PUT".equalsIgnoreCase(method) && path.equals("/api/admin/config");
    }

    private void writeError(HttpServletResponse response, int status, String error, String message) throws IOException {
        response.setStatus(status);
        response.setContentType("application/json;charset=UTF-8");
        response.getWriter().write("{\"error\":\"" + error + "\",\"message\":\"" + message + "\"}");
    }
}
