package com.aimsp.intelligence.domain.auth;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
import okhttp3.OkHttpClient;
import okhttp3.Request;
import okhttp3.Response;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.math.BigInteger;
import java.nio.charset.StandardCharsets;
import java.security.KeyFactory;
import java.security.Signature;
import java.security.interfaces.RSAPublicKey;
import java.security.spec.RSAPublicKeySpec;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.TimeUnit;

/**
 * Google Identity Services가 발급한 ID Token(JWT)의 RS256 서명 및 핵심 클레임
 * (iss, aud, exp, email_verified)을 Google 공식 JWKS 공개키로 검증한다.
 */
@Slf4j
@Component
public class GoogleIdTokenVerifier {

    private static final String GOOGLE_JWKS_URL = "https://www.googleapis.com/oauth2/v3/certs";
    private static final Set<String> VALID_ISSUERS = Set.of("https://accounts.google.com", "accounts.google.com");
    private static final long CLOCK_SKEW_SECONDS = 60L;
    private static final long JWKS_TTL_SECONDS = 3600L;
    private static final long FORCE_REFRESH_COOLDOWN_SECONDS = 60L;

    @FunctionalInterface
    public interface JwksProvider {
        Map<String, RSAPublicKey> fetchKeys() throws Exception;
    }

    public record VerifiedGoogleUser(
            String subject,
            String email,
            String name,
            String pictureUrl
    ) {
    }

    private final ObjectMapper objectMapper;
    private final JwksProvider jwksProvider;
    private final String googleClientId;

    private volatile Map<String, RSAPublicKey> cachedKeys = Map.of();
    private volatile Instant keysFetchedAt = Instant.EPOCH;

    @Autowired
    public GoogleIdTokenVerifier(
            ObjectMapper objectMapper,
            @Value("${app.auth.google-client-id:}") String googleClientId
    ) {
        this.objectMapper = objectMapper;
        this.googleClientId = googleClientId != null ? googleClientId.trim() : "";
        OkHttpClient httpClient = new OkHttpClient.Builder()
                .connectTimeout(10, TimeUnit.SECONDS)
                .readTimeout(10, TimeUnit.SECONDS)
                .build();
        this.jwksProvider = () -> fetchGoogleJwks(httpClient, objectMapper);
    }

    /** 단위 테스트에서 커스텀 JWKS 공급자와 Client ID를 주입하기 위한 생성자. */
    GoogleIdTokenVerifier(ObjectMapper objectMapper, String googleClientId, JwksProvider jwksProvider) {
        this.objectMapper = objectMapper;
        this.googleClientId = googleClientId != null ? googleClientId.trim() : "";
        this.jwksProvider = jwksProvider;
    }

    public boolean isConfigured() {
        return !googleClientId.isBlank();
    }

    public String getGoogleClientId() {
        return googleClientId;
    }

    public VerifiedGoogleUser verify(String idToken) {
        if (!isConfigured()) {
            throw new IllegalStateException("Google OAuth(GOOGLE_CLIENT_ID)가 설정되지 않았습니다.");
        }
        if (idToken == null || idToken.isBlank()) {
            throw new IllegalArgumentException("Google 인증 토큰이 비어 있습니다.");
        }

        String[] parts = idToken.split("\\.");
        if (parts.length != 3) {
            throw new IllegalArgumentException("올바르지 않은 Google ID 토큰 형식입니다.");
        }

        try {
            JsonNode header = objectMapper.readTree(Base64.getUrlDecoder().decode(parts[0]));
            String alg = header.path("alg").asText("");
            String kid = header.path("kid").asText("");
            if (!"RS256".equals(alg) || kid.isBlank()) {
                throw new IllegalArgumentException("지원하지 않는 Google ID 토큰 서명 알고리즘입니다.");
            }

            RSAPublicKey publicKey = resolvePublicKey(kid);
            if (publicKey == null) {
                throw new IllegalArgumentException("유효한 Google 서명 공개키를 찾을 수 없습니다.");
            }

            byte[] signedBytes = (parts[0] + "." + parts[1]).getBytes(StandardCharsets.US_ASCII);
            byte[] signatureBytes = Base64.getUrlDecoder().decode(parts[2]);

            Signature signature = Signature.getInstance("SHA256withRSA");
            signature.initVerify(publicKey);
            signature.update(signedBytes);
            if (!signature.verify(signatureBytes)) {
                throw new IllegalArgumentException("Google ID 토큰 서명 검증에 실패했습니다.");
            }

            JsonNode payload = objectMapper.readTree(Base64.getUrlDecoder().decode(parts[1]));
            String iss = payload.path("iss").asText("");
            if (!VALID_ISSUERS.contains(iss)) {
                throw new IllegalArgumentException("신뢰할 수 없는 토큰 발급자(iss)입니다.");
            }

            String aud = payload.path("aud").asText("");
            if (!googleClientId.equals(aud)) {
                throw new IllegalArgumentException("애플리케이션 클라이언트 ID(aud)가 일치하지 않습니다.");
            }

            long exp = payload.path("exp").asLong(0L);
            long nowEpoch = Instant.now().getEpochSecond();
            if (exp <= nowEpoch - CLOCK_SKEW_SECONDS) {
                throw new IllegalArgumentException("만료된 Google ID 토큰입니다. 다시 로그인해 주세요.");
            }

            boolean emailVerified = payload.path("email_verified").asBoolean(false);
            String email = payload.path("email").asText("").trim().toLowerCase(Locale.ROOT);
            if (!emailVerified || email.isBlank()) {
                throw new IllegalArgumentException("이메일 인증이 완료된 Google 계정만 로그인할 수 있습니다.");
            }

            String sub = payload.path("sub").asText("");
            String name = payload.path("name").asText("").trim();
            String picture = payload.path("picture").asText("").trim();
            if (!picture.isBlank() && !picture.startsWith("https://")) {
                picture = "";
            }

            return new VerifiedGoogleUser(sub, email, name.isBlank() ? email : name, picture.isBlank() ? null : picture);
        } catch (IllegalArgumentException | IllegalStateException e) {
            throw e;
        } catch (Exception e) {
            log.warn("Google ID 토큰 검증 중 오류 발생: {}", e.getMessage());
            throw new IllegalArgumentException("Google ID 토큰을 검증할 수 없습니다.");
        }
    }

    private RSAPublicKey resolvePublicKey(String kid) throws Exception {
        Instant now = Instant.now();
        boolean expired = Duration.between(keysFetchedAt, now).getSeconds() >= JWKS_TTL_SECONDS;
        RSAPublicKey key = cachedKeys.get(kid);
        if (key != null && !expired) {
            return key;
        }
        synchronized (this) {
            now = Instant.now();
            key = cachedKeys.get(kid);
            boolean stillExpired = Duration.between(keysFetchedAt, now).getSeconds() >= JWKS_TTL_SECONDS;
            boolean canForceRefresh = Duration.between(keysFetchedAt, now).getSeconds() >= FORCE_REFRESH_COOLDOWN_SECONDS;
            if (key != null && !stillExpired) {
                return key;
            }
            if (stillExpired || (key == null && canForceRefresh)) {
                cachedKeys = jwksProvider.fetchKeys();
                keysFetchedAt = Instant.now();
            }
            return cachedKeys.get(kid);
        }
    }

    private static Map<String, RSAPublicKey> fetchGoogleJwks(OkHttpClient httpClient, ObjectMapper mapper) throws Exception {
        Request request = new Request.Builder()
                .url(GOOGLE_JWKS_URL)
                .header("Accept", "application/json")
                .get()
                .build();
        try (Response response = httpClient.newCall(request).execute()) {
            if (!response.isSuccessful() || response.body() == null) {
                throw new IllegalStateException("Google 공개키(JWKS) 조회 실패: HTTP " + response.code());
            }
            JsonNode root = mapper.readTree(response.body().string());
            JsonNode keys = root.path("keys");
            Map<String, RSAPublicKey> result = new HashMap<>();
            KeyFactory keyFactory = KeyFactory.getInstance("RSA");
            for (JsonNode keyNode : keys) {
                if (!"RSA".equals(keyNode.path("kty").asText())) continue;
                String kid = keyNode.path("kid").asText("");
                String n = keyNode.path("n").asText("");
                String e = keyNode.path("e").asText("");
                if (kid.isBlank() || n.isBlank() || e.isBlank()) continue;
                BigInteger modulus = new BigInteger(1, Base64.getUrlDecoder().decode(n));
                BigInteger exponent = new BigInteger(1, Base64.getUrlDecoder().decode(e));
                RSAPublicKey pubKey = (RSAPublicKey) keyFactory.generatePublic(new RSAPublicKeySpec(modulus, exponent));
                result.put(kid, pubKey);
            }
            return Map.copyOf(result);
        }
    }
}
