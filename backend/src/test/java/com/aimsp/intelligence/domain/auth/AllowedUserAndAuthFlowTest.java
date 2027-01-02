package com.aimsp.intelligence.domain.auth;

import com.aimsp.intelligence.dto.AuthDto;
import com.aimsp.intelligence.exception.ForbiddenException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.mock.web.MockHttpServletRequest;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.BDDMockito.given;
import static org.mockito.Mockito.verify;

@ExtendWith(MockitoExtension.class)
class AllowedUserAndAuthFlowTest {

    @Mock
    private AllowedUserRepository allowedUserRepository;

    @Mock
    private GoogleIdTokenVerifier googleIdTokenVerifier;

    @Test
    void 부트스트랩은_초기_관리자_이메일을_중복_없이_소문자로_등록한다() {
        AllowedUserBootstrap bootstrap = new AllowedUserBootstrap(allowedUserRepository);
        given(allowedUserRepository.existsByEmailIgnoreCase("admin@company.com")).willReturn(false);
        given(allowedUserRepository.existsByEmailIgnoreCase("existing@company.com")).willReturn(true);

        int added = bootstrap.seedUsers("Admin@Company.com, existing@company.com, invalid-token", AllowedUser.ROLE_ADMIN);

        assertThat(added).isEqualTo(1);
        ArgumentCaptor<AllowedUser> captor = ArgumentCaptor.forClass(AllowedUser.class);
        verify(allowedUserRepository).save(captor.capture());
        assertThat(captor.getValue().getEmail()).isEqualTo("admin@company.com");
        assertThat(captor.getValue().getRole()).isEqualTo(AllowedUser.ROLE_ADMIN);
        assertThat(captor.getValue().isEnabled()).isTrue();
    }

    @Test
    void 미등록_Google_계정은_403_예외로_차단되고_허가_계정은_HttpOnly_세션_쿠키를_받는다() {
        SessionTokenService sessionService = new SessionTokenService(
                new ObjectMapper(), "session-secret-for-test-1234567890", "", 12, false);
        AuthController controller = new AuthController(googleIdTokenVerifier, allowedUserRepository, sessionService);
        MockHttpServletRequest httpReq = new MockHttpServletRequest("POST", "/api/auth/google");
        httpReq.addHeader("X-Forwarded-Proto", "https");

        // 1) 미등록 이메일 거부
        given(googleIdTokenVerifier.verify("unregistered-token"))
                .willReturn(new GoogleIdTokenVerifier.VerifiedGoogleUser("sub1", "stranger@gmail.com", "외부인", null));
        given(allowedUserRepository.findByEmailIgnoreCase("stranger@gmail.com"))
                .willReturn(Optional.empty());

        assertThatThrownBy(() -> controller.loginWithGoogle(new AuthDto.GoogleLoginRequest("unregistered-token"), httpReq))
                .isInstanceOf(ForbiddenException.class)
                .hasMessageContaining("허가되지 않은");

        // 2) 허가된 관리자 이메일 로그인 성공 + HttpOnly 쿠키 발급
        AllowedUser admin = new AllowedUser();
        admin.setId(1L);
        admin.setEmail("admin@company.com");
        admin.setRole(AllowedUser.ROLE_ADMIN);
        admin.setEnabled(true);

        given(googleIdTokenVerifier.verify("valid-admin-token"))
                .willReturn(new GoogleIdTokenVerifier.VerifiedGoogleUser("sub2", "admin@company.com", "관리자", "https://lh3.googleusercontent.com/a.png"));
        given(googleIdTokenVerifier.getGoogleClientId()).willReturn("client-id");
        given(allowedUserRepository.findByEmailIgnoreCase("admin@company.com")).willReturn(Optional.of(admin));
        given(allowedUserRepository.save(any(AllowedUser.class))).willAnswer(inv -> inv.getArgument(0));

        ResponseEntity<AuthDto.AuthStatusResponse> response =
                controller.loginWithGoogle(new AuthDto.GoogleLoginRequest("valid-admin-token"), httpReq);

        assertThat(response.getStatusCode().value()).isEqualTo(200);
        assertThat(response.getBody()).isNotNull();
        assertThat(response.getBody().authenticated()).isTrue();
        assertThat(response.getBody().user().role()).isEqualTo("ADMIN");
        String setCookie = response.getHeaders().getFirst(HttpHeaders.SET_COOKIE);
        assertThat(setCookie).contains("AIMSP_SESSION=").contains("HttpOnly").contains("Secure").contains("SameSite=Lax");
    }

    @Test
    void 본인_계정_비활성화_및_마지막_관리자_삭제를_방지한다() {
        AllowedUserService service = new AllowedUserService(allowedUserRepository);
        AllowedUser admin = new AllowedUser();
        admin.setId(1L);
        admin.setEmail("admin@company.com");
        admin.setRole(AllowedUser.ROLE_ADMIN);
        admin.setEnabled(true);

        AuthPrincipal self = new AuthPrincipal("admin@company.com", "관리자", "ADMIN", null, "SESSION");
        given(allowedUserRepository.findById(1L)).willReturn(Optional.of(admin));

        assertThatThrownBy(() -> service.updateUser(1L, new AuthDto.UpdateAllowedUserRequest(null, null, false), self))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("본인");

        AuthPrincipal otherAdmin = new AuthPrincipal("other@company.com", "다른관리자", "ADMIN", null, "SESSION");
        given(allowedUserRepository.countByRoleAndEnabledTrue(AllowedUser.ROLE_ADMIN)).willReturn(1L);
        assertThatThrownBy(() -> service.deleteUser(1L, otherAdmin))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("마지막 활성 관리자");
    }
}
