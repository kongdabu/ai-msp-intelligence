package com.aimsp.intelligence.config;

import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.util.ReflectionTestUtils;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class ApiTokenFilterTest {

    @Test
    void 토큰이_설정된_경우_조회_API도_인증_없이_401을_반환한다() throws Exception {
        ApiTokenFilter filter = new ApiTokenFilter();
        ReflectionTestUtils.setField(filter, "secretToken", "fde-secret-token");

        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/engagements");
        MockHttpServletResponse response = new MockHttpServletResponse();

        filter.doFilter(request, response, new MockFilterChain());

        assertThat(response.getStatus()).isEqualTo(401);
        assertThat(response.getContentAsString()).contains("인증이 필요합니다");
    }

    @Test
    void 올바른_토큰을_보내면_통과한다() throws Exception {
        ApiTokenFilter filter = new ApiTokenFilter();
        ReflectionTestUtils.setField(filter, "secretToken", "fde-secret-token");

        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/engagements");
        request.addHeader("X-API-Token", "fde-secret-token");
        MockHttpServletResponse response = new MockHttpServletResponse();
        MockFilterChain chain = new MockFilterChain();

        filter.doFilter(request, response, chain);

        assertThat(response.getStatus()).isEqualTo(200);
        assertThat(chain.getRequest()).isNotNull();
    }

    @Test
    void 인증상태_조회와_OPTIONS와_헬스체크는_토큰_없이_통과한다() throws Exception {
        ApiTokenFilter filter = new ApiTokenFilter();
        ReflectionTestUtils.setField(filter, "secretToken", "fde-secret-token");

        for (String[] pair : new String[][]{
                {"GET", "/api/admin/auth-status"},
                {"OPTIONS", "/api/engagements"},
                {"GET", "/actuator/health"}
        }) {
            MockHttpServletRequest request = new MockHttpServletRequest(pair[0], pair[1]);
            MockHttpServletResponse response = new MockHttpServletResponse();
            MockFilterChain chain = new MockFilterChain();

            filter.doFilter(request, response, chain);

            assertThat(response.getStatus()).isEqualTo(200);
            assertThat(chain.getRequest()).isNotNull();
        }
    }

    @Test
    void 토큰이_비어있으면_로컬_개발_모드로_통과한다() throws Exception {
        ApiTokenFilter filter = new ApiTokenFilter();
        ReflectionTestUtils.setField(filter, "secretToken", "");

        MockHttpServletRequest request = new MockHttpServletRequest("POST", "/api/engagements");
        MockHttpServletResponse response = new MockHttpServletResponse();
        MockFilterChain chain = new MockFilterChain();

        filter.doFilter(request, response, chain);

        assertThat(response.getStatus()).isEqualTo(200);
        assertThat(chain.getRequest()).isNotNull();
    }

    @Test
    void 운영_프로필에서_토큰이_비어있으면_기동을_차단한다() {
        ApiTokenFilter filter = new ApiTokenFilter();
        MockEnvironment env = new MockEnvironment();
        env.setActiveProfiles("prod");
        ReflectionTestUtils.setField(filter, "environment", env);
        ReflectionTestUtils.setField(filter, "secretToken", "");

        assertThatThrownBy(filter::validateProductionSecurityConfig)
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("API_SECRET_TOKEN");
    }

    @Test
    void 운영_프로필에서_토큰이_설정되어_있으면_정상_기동한다() {
        ApiTokenFilter filter = new ApiTokenFilter();
        MockEnvironment env = new MockEnvironment();
        env.setActiveProfiles("prod");
        ReflectionTestUtils.setField(filter, "environment", env);
        ReflectionTestUtils.setField(filter, "secretToken", "prod-secret-token-value");

        assertThatCode(filter::validateProductionSecurityConfig).doesNotThrowAnyException();
    }
}
