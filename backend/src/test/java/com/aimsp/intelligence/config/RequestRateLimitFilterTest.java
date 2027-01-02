package com.aimsp.intelligence.config;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.util.ReflectionTestUtils;

import static org.assertj.core.api.Assertions.assertThat;

class RequestRateLimitFilterTest {

    @Test
    void 인증_검증_API는_분당_제한을_초과하면_429를_반환한다() throws Exception {
        RequestRateLimitFilter filter = new RequestRateLimitFilter();
        ReflectionTestUtils.setField(filter, "authVerifyPerMinute", 2);

        for (int i = 0; i < 2; i++) {
            MockHttpServletRequest req = new MockHttpServletRequest("POST", "/api/admin/verify-token");
            req.setRemoteAddr("198.51.100.10");
            MockHttpServletResponse res = new MockHttpServletResponse();
            filter.doFilter(req, res, new MockFilterChain());
            assertThat(res.getStatus()).isEqualTo(200);
        }

        MockHttpServletRequest blockedReq = new MockHttpServletRequest("POST", "/api/admin/verify-token");
        blockedReq.setRemoteAddr("198.51.100.10");
        MockHttpServletResponse blockedRes = new MockHttpServletResponse();
        filter.doFilter(blockedReq, blockedRes, new MockFilterChain());

        assertThat(blockedRes.getStatus()).isEqualTo(429);
        assertThat(blockedRes.getHeader("Retry-After")).isEqualTo("60");
    }

    @Test
    void X_Forwarded_For_헤더_위조로_요청_제한을_우회할_수_없다() throws Exception {
        RequestRateLimitFilter filter = new RequestRateLimitFilter();
        ReflectionTestUtils.setField(filter, "manualJobsPerMinute", 1);
        ReflectionTestUtils.setField(filter, "trustForwardedFor", false);

        MockHttpServletRequest first = new MockHttpServletRequest("POST", "/api/strategy-reports/generate");
        first.setRemoteAddr("203.0.113.5");
        first.addHeader("X-Forwarded-For", "1.1.1.1");
        MockHttpServletResponse firstRes = new MockHttpServletResponse();
        filter.doFilter(first, firstRes, new MockFilterChain());
        assertThat(firstRes.getStatus()).isEqualTo(200);

        MockHttpServletRequest spoofed = new MockHttpServletRequest("POST", "/api/strategy-reports/generate");
        spoofed.setRemoteAddr("203.0.113.5");
        spoofed.addHeader("X-Forwarded-For", "9.9.9.9");
        MockHttpServletResponse spoofedRes = new MockHttpServletResponse();
        filter.doFilter(spoofed, spoofedRes, new MockFilterChain());

        assertThat(spoofedRes.getStatus()).isEqualTo(429);
    }
}
