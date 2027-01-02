package com.aimsp.intelligence.domain.auth;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Component;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.Locale;
import java.util.Optional;

/**
 * 브라우저 인증용 HttpOnly 세션 쿠키의 HMAC-SHA256 서명 토큰 발급·검증을 담당한다.
 */
@Slf4j
@Component
public class SessionTokenService {

    public static final String SESSION_COOKIE_NAME = "AIMSP_SESSION";
    private static final String HMAC_ALGORITHM = "HmacSHA256";

    public record SessionClaims(String email, String role, long expiresAtEpoch) {
    }

    private final ObjectMapper objectMapper;
    private final byte[] signingKey;
    private final long sessionTtlHours;
    private final boolean cookieSecure;

    public SessionTokenService(
            ObjectMapper objectMapper,
            @Value("${app.auth.session-secret:}") String sessionSecret,
            @Value("${app.api.secret-token:}") String apiSecretToken,
            @Value("${app.auth.session-ttl-hours:12}") long sessionTtlHours,
            @Value("${app.auth.cookie-secure:false}") boolean cookieSecure
    ) {
        this.objectMapper = objectMapper;
        this.signingKey = deriveSigningKey(sessionSecret, apiSecretToken);
        this.sessionTtlHours = Math.max(1L, sessionTtlHours);
        this.cookieSecure = cookieSecure;
    }

    public String createToken(AllowedUser user) {
        try {
            Instant now = Instant.now();
            long exp = now.plus(Duration.ofHours(sessionTtlHours)).getEpochSecond();

            ObjectNode payload = objectMapper.createObjectNode();
            payload.put("email", user.getEmail().trim().toLowerCase(Locale.ROOT));
            payload.put("role", user.getRole());
            payload.put("iat", now.getEpochSecond());
            payload.put("exp", exp);

            String payloadB64 = Base64.getUrlEncoder().withoutPadding()
                    .encodeToString(objectMapper.writeValueAsBytes(payload));
            String sigB64 = Base64.getUrlEncoder().withoutPadding()
                    .encodeToString(hmacSha256(payloadB64.getBytes(StandardCharsets.US_ASCII)));
            return payloadB64 + "." + sigB64;
        } catch (Exception e) {
            throw new IllegalStateException("세션 토큰 생성에 실패했습니다.", e);
        }
    }

    public Optional<SessionClaims> verifyToken(String token) {
        if (token == null || token.isBlank()) {
            return Optional.empty();
        }
        String[] parts = token.split("\\.");
        if (parts.length != 2) {
            return Optional.empty();
        }
        try {
            byte[] expectedSig = hmacSha256(parts[0].getBytes(StandardCharsets.US_ASCII));
            byte[] actualSig = Base64.getUrlDecoder().decode(parts[1]);
            if (!MessageDigest.isEqual(expectedSig, actualSig)) {
                return Optional.empty();
            }

            JsonNode payload = objectMapper.readTree(Base64.getUrlDecoder().decode(parts[0]));
            long exp = payload.path("exp").asLong(0L);
            if (exp <= Instant.now().getEpochSecond()) {
                return Optional.empty();
            }

            String email = payload.path("email").asText("").trim().toLowerCase(Locale.ROOT);
            String role = payload.path("role").asText(AllowedUser.ROLE_MEMBER);
            if (email.isBlank()) {
                return Optional.empty();
            }
            return Optional.of(new SessionClaims(email, role, exp));
        } catch (Exception e) {
            log.debug("세션 토큰 검증 실패: {}", e.getMessage());
            return Optional.empty();
        }
    }

    public Optional<String> extractCookieToken(HttpServletRequest request) {
        Cookie[] cookies = request.getCookies();
        if (cookies == null) {
            return Optional.empty();
        }
        for (Cookie cookie : cookies) {
            if (SESSION_COOKIE_NAME.equals(cookie.getName()) && cookie.getValue() != null && !cookie.getValue().isBlank()) {
                return Optional.of(cookie.getValue());
            }
        }
        return Optional.empty();
    }

    public ResponseCookie buildSessionCookie(String token, boolean requestSecure) {
        return ResponseCookie.from(SESSION_COOKIE_NAME, token)
                .httpOnly(true)
                .secure(cookieSecure || requestSecure)
                .sameSite("Lax")
                .path("/api")
                .maxAge(Duration.ofHours(sessionTtlHours))
                .build();
    }

    public ResponseCookie buildLogoutCookie(boolean requestSecure) {
        return ResponseCookie.from(SESSION_COOKIE_NAME, "")
                .httpOnly(true)
                .secure(cookieSecure || requestSecure)
                .sameSite("Lax")
                .path("/api")
                .maxAge(Duration.ZERO)
                .build();
    }

    private byte[] hmacSha256(byte[] data) throws Exception {
        Mac mac = Mac.getInstance(HMAC_ALGORITHM);
        mac.init(new SecretKeySpec(signingKey, HMAC_ALGORITHM));
        return mac.doFinal(data);
    }

    private static byte[] deriveSigningKey(String sessionSecret, String apiSecretToken) {
        try {
            MessageDigest sha256 = MessageDigest.getInstance("SHA-256");
            if (sessionSecret != null && !sessionSecret.isBlank()) {
                return sha256.digest(("aimsp-session-secret-v1:" + sessionSecret.trim()).getBytes(StandardCharsets.UTF_8));
            }
            if (apiSecretToken != null && !apiSecretToken.isBlank()) {
                return sha256.digest(("aimsp-session-derived-v1:" + apiSecretToken.trim()).getBytes(StandardCharsets.UTF_8));
            }
            byte[] ephemeral = new byte[32];
            new SecureRandom().nextBytes(ephemeral);
            return ephemeral;
        } catch (Exception e) {
            throw new IllegalStateException("세션 서명 키 초기화 실패", e);
        }
    }
}
