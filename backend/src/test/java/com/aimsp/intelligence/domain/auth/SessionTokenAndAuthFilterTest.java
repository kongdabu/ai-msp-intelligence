package com.aimsp.intelligence.domain.auth;

import com.aimsp.intelligence.config.ApiTokenFilter;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.BDDMockito.given;

@ExtendWith(MockitoExtension.class)
class SessionTokenAndAuthFilterTest {

    @Mock
    private AllowedUserRepository allowedUserRepository;

    @Test
    void 유효한_세션_쿠키와_활성_사용자는_인증에_통과하고_비활성_사용자는_즉시_차단된다() throws Exception {
        SessionTokenService sessionService = new SessionTokenService(
                new ObjectMapper(), "very-strong-session-secret-key-32chars!", "", 12, true);

        AllowedUser activeMember = new AllowedUser();
        activeMember.setEmail("member@company.com");
        activeMember.setName("팀원");
        activeMember.setRole(AllowedUser.ROLE_MEMBER);
        activeMember.setEnabled(true);

        String token = sessionService.createToken(activeMember);
        assertThat(sessionService.verifyToken(token)).isPresent();
        assertThat(sessionService.verifyToken(token + "tampered")).isEmpty();

        ApiTokenFilter filter = new ApiTokenFilter();
        ReflectionTestUtils.setField(filter, "googleClientId", "test-client-id");
        ReflectionTestUtils.setField(filter, "secretToken", "mcp-service-token");
        ReflectionTestUtils.setField(filter, "sessionTokenService", sessionService);
        ReflectionTestUtils.setField(filter, "allowedUserRepository", allowedUserRepository);

        given(allowedUserRepository.findByEmailIgnoreCase("member@company.com"))
                .willReturn(Optional.of(activeMember));

        // 1) 일반 실무 API는 MEMBER 세션 쿠키로 통과
        MockHttpServletRequest okReq = new MockHttpServletRequest("GET", "/api/engagements");
        okReq.setCookies(new Cookie(SessionTokenService.SESSION_COOKIE_NAME, token));
        MockHttpServletResponse okRes = new MockHttpServletResponse();
        MockFilterChain okChain = new MockFilterChain();
        filter.doFilter(okReq, okRes, okChain);
        assertThat(okRes.getStatus()).isEqualTo(200);
        assertThat(okChain.getRequest()).isNotNull();

        // 2) 관리자 전용 API는 MEMBER에게 403 반환
        MockHttpServletRequest adminReq = new MockHttpServletRequest("GET", "/api/admin/users");
        adminReq.setCookies(new Cookie(SessionTokenService.SESSION_COOKIE_NAME, token));
        MockHttpServletResponse adminRes = new MockHttpServletResponse();
        filter.doFilter(adminReq, adminRes, new MockFilterChain());
        assertThat(adminRes.getStatus()).isEqualTo(403);

        // 3) DB에서 비활성화되면 기존 세션 쿠키도 즉시 401 차단
        activeMember.setEnabled(false);
        MockHttpServletRequest disabledReq = new MockHttpServletRequest("GET", "/api/engagements");
        disabledReq.setCookies(new Cookie(SessionTokenService.SESSION_COOKIE_NAME, token));
        MockHttpServletResponse disabledRes = new MockHttpServletResponse();
        filter.doFilter(disabledReq, disabledRes, new MockFilterChain());
        assertThat(disabledRes.getStatus()).isEqualTo(401);

        // 4) MCP 서버용 X-API-Token 헤더는 여전히 정상 통과
        MockHttpServletRequest mcpReq = new MockHttpServletRequest("POST", "/api/v1/radar/reports");
        mcpReq.addHeader("X-API-Token", "mcp-service-token");
        MockHttpServletResponse mcpRes = new MockHttpServletResponse();
        MockFilterChain mcpChain = new MockFilterChain();
        filter.doFilter(mcpReq, mcpRes, mcpChain);
        assertThat(mcpRes.getStatus()).isEqualTo(200);
        assertThat(mcpChain.getRequest()).isNotNull();
    }
}
