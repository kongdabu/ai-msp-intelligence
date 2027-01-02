package com.aimsp.intelligence.domain.auth;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;

import java.nio.charset.StandardCharsets;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.Signature;
import java.security.interfaces.RSAPrivateKey;
import java.security.interfaces.RSAPublicKey;
import java.time.Instant;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class GoogleIdTokenVerifierTest {

    private static RSAPublicKey publicKey;
    private static RSAPrivateKey privateKey;
    private static final ObjectMapper MAPPER = new ObjectMapper();
    private static final String CLIENT_ID = "test-client-id.apps.googleusercontent.com";

    @BeforeAll
    static void initKeys() throws Exception {
        KeyPairGenerator gen = KeyPairGenerator.getInstance("RSA");
        gen.initialize(2048);
        KeyPair pair = gen.generateKeyPair();
        publicKey = (RSAPublicKey) pair.getPublic();
        privateKey = (RSAPrivateKey) pair.getPrivate();
    }

    @Test
    void 유효한_RS256_Google_ID_토큰은_검증에_성공하고_정규화된_이메일을_반환한다() throws Exception {
        GoogleIdTokenVerifier verifier = new GoogleIdTokenVerifier(MAPPER, CLIENT_ID, () -> Map.of("kid-1", publicKey));
        String token = signJwt("kid-1", Map.of(
                "iss", "https://accounts.google.com",
                "aud", CLIENT_ID,
                "sub", "google-sub-123",
                "email", "Admin@Company.com",
                "email_verified", true,
                "name", "홍길동",
                "picture", "https://lh3.googleusercontent.com/avatar.png",
                "exp", Instant.now().plusSeconds(300).getEpochSecond()
        ));

        GoogleIdTokenVerifier.VerifiedGoogleUser user = verifier.verify(token);

        assertThat(user.email()).isEqualTo("admin@company.com");
        assertThat(user.name()).isEqualTo("홍길동");
        assertThat(user.pictureUrl()).isEqualTo("https://lh3.googleusercontent.com/avatar.png");
    }

    @Test
    void 서명이_변조된_토큰은_검증을_거부한다() throws Exception {
        GoogleIdTokenVerifier verifier = new GoogleIdTokenVerifier(MAPPER, CLIENT_ID, () -> Map.of("kid-1", publicKey));
        String token = signJwt("kid-1", Map.of(
                "iss", "https://accounts.google.com",
                "aud", CLIENT_ID,
                "email", "admin@company.com",
                "email_verified", true,
                "exp", Instant.now().plusSeconds(300).getEpochSecond()
        ));
        String tampered = token.substring(0, token.length() - 4) + "AAAA";

        assertThatThrownBy(() -> verifier.verify(tampered))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("서명");
    }

    @Test
    void aud_불일치_또는_만료_또는_미인증_이메일_토큰은_거부한다() throws Exception {
        GoogleIdTokenVerifier verifier = new GoogleIdTokenVerifier(MAPPER, CLIENT_ID, () -> Map.of("kid-1", publicKey));

        String wrongAud = signJwt("kid-1", Map.of(
                "iss", "https://accounts.google.com",
                "aud", "other-client.apps.googleusercontent.com",
                "email", "admin@company.com",
                "email_verified", true,
                "exp", Instant.now().plusSeconds(300).getEpochSecond()
        ));
        assertThatThrownBy(() -> verifier.verify(wrongAud)).isInstanceOf(IllegalArgumentException.class);

        String expired = signJwt("kid-1", Map.of(
                "iss", "https://accounts.google.com",
                "aud", CLIENT_ID,
                "email", "admin@company.com",
                "email_verified", true,
                "exp", Instant.now().minusSeconds(120).getEpochSecond()
        ));
        assertThatThrownBy(() -> verifier.verify(expired)).isInstanceOf(IllegalArgumentException.class);

        String unverifiedEmail = signJwt("kid-1", Map.of(
                "iss", "https://accounts.google.com",
                "aud", CLIENT_ID,
                "email", "admin@company.com",
                "email_verified", false,
                "exp", Instant.now().plusSeconds(300).getEpochSecond()
        ));
        assertThatThrownBy(() -> verifier.verify(unverifiedEmail)).isInstanceOf(IllegalArgumentException.class);
    }

    private static String signJwt(String kid, Map<String, Object> claims) throws Exception {
        Map<String, Object> header = new LinkedHashMap<>();
        header.put("alg", "RS256");
        header.put("typ", "JWT");
        header.put("kid", kid);

        String headerB64 = Base64.getUrlEncoder().withoutPadding()
                .encodeToString(MAPPER.writeValueAsBytes(header));
        String payloadB64 = Base64.getUrlEncoder().withoutPadding()
                .encodeToString(MAPPER.writeValueAsBytes(claims));
        String signingInput = headerB64 + "." + payloadB64;

        Signature sig = Signature.getInstance("SHA256withRSA");
        sig.initSign(privateKey);
        sig.update(signingInput.getBytes(StandardCharsets.US_ASCII));
        String sigB64 = Base64.getUrlEncoder().withoutPadding().encodeToString(sig.sign());
        return signingInput + "." + sigB64;
    }
}
