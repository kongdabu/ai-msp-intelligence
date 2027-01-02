package com.aimsp.intelligence.domain.auth;

import com.aimsp.intelligence.dto.AuthDto;
import com.aimsp.intelligence.exception.ForbiddenException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.Map;

/**
 * Google OAuth 로그인, 세션 상태 조회 및 로그아웃 엔드포인트.
 */
@Slf4j
@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final GoogleIdTokenVerifier googleIdTokenVerifier;
    private final AllowedUserRepository allowedUserRepository;
    private final SessionTokenService sessionTokenService;

    @Value("${app.api.secret-token:}")
    private String apiSecretToken;

    @GetMapping("/status")
    public ResponseEntity<AuthDto.AuthStatusResponse> getAuthStatus(HttpServletRequest request) {
        String authMode = resolveAuthMode();
        boolean authRequired = !"DISABLED".equals(authMode);
        AuthPrincipal principal = (AuthPrincipal) request.getAttribute(AuthPrincipal.REQUEST_ATTR);
        boolean authenticated = principal != null;
        AuthDto.UserProfile profile = principal != null
                ? new AuthDto.UserProfile(principal.email(), principal.name(), principal.role(), principal.pictureUrl(), principal.authType())
                : null;

        return ResponseEntity.ok(new AuthDto.AuthStatusResponse(
                authMode,
                authRequired,
                authenticated,
                googleIdTokenVerifier.isConfigured() ? googleIdTokenVerifier.getGoogleClientId() : null,
                profile
        ));
    }

    @PostMapping("/google")
    @Transactional
    public ResponseEntity<AuthDto.AuthStatusResponse> loginWithGoogle(
            @Valid @RequestBody AuthDto.GoogleLoginRequest body,
            HttpServletRequest request
    ) {
        GoogleIdTokenVerifier.VerifiedGoogleUser verified = googleIdTokenVerifier.verify(body.credential());

        AllowedUser allowedUser = allowedUserRepository.findByEmailIgnoreCase(verified.email())
                .orElseThrow(() -> {
                    log.warn("미허가 Google 계정 로그인 차단: email={}", verified.email());
                    return new ForbiddenException("접근이 허가되지 않은 Google 계정입니다. 관리자에게 계정 등록을 요청해 주세요.");
                });

        if (!allowedUser.isEnabled()) {
            log.warn("비활성화된 Google 계정 로그인 차단: email={}", verified.email());
            throw new ForbiddenException("비활성화된 계정입니다. 관리자에게 문의해 주세요.");
        }

        if (verified.name() != null && !verified.name().isBlank()) {
            allowedUser.setName(verified.name());
        }
        if (verified.pictureUrl() != null && !verified.pictureUrl().isBlank()) {
            allowedUser.setPictureUrl(verified.pictureUrl());
        }
        allowedUser.setLastLoginAt(LocalDateTime.now());
        AllowedUser saved = allowedUserRepository.save(allowedUser);

        String sessionToken = sessionTokenService.createToken(saved);
        ResponseCookie cookie = sessionTokenService.buildSessionCookie(sessionToken, isHttpsRequest(request));
        log.info("Google OAuth 로그인 성공: email={} role={}", saved.getEmail(), saved.getRole());

        return ResponseEntity.ok()
                .header(HttpHeaders.SET_COOKIE, cookie.toString())
                .body(new AuthDto.AuthStatusResponse(
                        "GOOGLE_OAUTH",
                        true,
                        true,
                        googleIdTokenVerifier.getGoogleClientId(),
                        AuthDto.UserProfile.from(saved, AuthPrincipal.AUTH_TYPE_SESSION)
                ));
    }

    @PostMapping("/logout")
    public ResponseEntity<Map<String, Object>> logout(HttpServletRequest request) {
        ResponseCookie expired = sessionTokenService.buildLogoutCookie(isHttpsRequest(request));
        return ResponseEntity.ok()
                .header(HttpHeaders.SET_COOKIE, expired.toString())
                .body(Map.of("loggedOut", true));
    }

    private String resolveAuthMode() {
        if (googleIdTokenVerifier.isConfigured()) {
            return "GOOGLE_OAUTH";
        }
        if (apiSecretToken != null && !apiSecretToken.isBlank()) {
            return "API_TOKEN";
        }
        return "DISABLED";
    }

    private boolean isHttpsRequest(HttpServletRequest request) {
        String forwardedProto = request.getHeader("X-Forwarded-Proto");
        return request.isSecure() || "https".equalsIgnoreCase(forwardedProto);
    }
}
