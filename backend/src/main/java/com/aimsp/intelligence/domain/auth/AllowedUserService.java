package com.aimsp.intelligence.domain.auth;

import com.aimsp.intelligence.dto.AuthDto;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Locale;

/**
 * 허가된 Google 사용자(Allowlist) 등록·수정·비활성화·삭제 비즈니스 로직.
 */
@Service
@RequiredArgsConstructor
public class AllowedUserService {

    private final AllowedUserRepository allowedUserRepository;

    @Transactional(readOnly = true)
    public List<AuthDto.AllowedUserResponse> listUsers() {
        return allowedUserRepository.findAllByOrderByRoleAscEmailAsc().stream()
                .map(AuthDto.AllowedUserResponse::from)
                .toList();
    }

    @Transactional
    public AuthDto.AllowedUserResponse createUser(AuthDto.CreateAllowedUserRequest req, AuthPrincipal actor) {
        String normalizedEmail = req.email().trim().toLowerCase(Locale.ROOT);
        if (allowedUserRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new IllegalArgumentException("이미 등록된 이메일입니다: " + normalizedEmail);
        }

        AllowedUser user = new AllowedUser();
        user.setEmail(normalizedEmail);
        user.setName(req.name() != null && !req.name().isBlank()
                ? req.name().trim()
                : normalizedEmail.substring(0, normalizedEmail.indexOf('@')));
        user.setRole(req.role() != null && !req.role().isBlank() ? req.role().toUpperCase(Locale.ROOT) : AllowedUser.ROLE_MEMBER);
        user.setEnabled(req.enabled() == null || req.enabled());
        user.setCreatedBy(actor != null ? actor.email() : "ADMIN");

        return AuthDto.AllowedUserResponse.from(allowedUserRepository.save(user));
    }

    @Transactional
    public AuthDto.AllowedUserResponse updateUser(Long id, AuthDto.UpdateAllowedUserRequest req, AuthPrincipal actor) {
        AllowedUser user = allowedUserRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("허가 사용자를 찾을 수 없습니다: " + id));

        boolean isSelf = actor != null && user.getEmail().equalsIgnoreCase(actor.email());
        String nextRole = req.role() != null && !req.role().isBlank() ? req.role().toUpperCase(Locale.ROOT) : user.getRole();
        boolean nextEnabled = req.enabled() != null ? req.enabled() : user.isEnabled();

        if (isSelf && !nextEnabled) {
            throw new IllegalArgumentException("현재 로그인된 본인 계정은 비활성화할 수 없습니다.");
        }
        if (isSelf && user.isAdmin() && !AllowedUser.ROLE_ADMIN.equals(nextRole)) {
            throw new IllegalArgumentException("현재 로그인된 본인 계정의 관리자 권한은 직접 해제할 수 없습니다.");
        }
        if (user.isAdmin() && user.isEnabled()
                && (!nextEnabled || !AllowedUser.ROLE_ADMIN.equals(nextRole))
                && allowedUserRepository.countByRoleAndEnabledTrue(AllowedUser.ROLE_ADMIN) <= 1) {
            throw new IllegalArgumentException("최소 1명의 활성 관리자(ADMIN) 계정이 필요합니다.");
        }

        if (req.name() != null && !req.name().isBlank()) {
            user.setName(req.name().trim());
        }
        user.setRole(nextRole);
        user.setEnabled(nextEnabled);
        return AuthDto.AllowedUserResponse.from(allowedUserRepository.save(user));
    }

    @Transactional
    public void deleteUser(Long id, AuthPrincipal actor) {
        AllowedUser user = allowedUserRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("허가 사용자를 찾을 수 없습니다: " + id));

        if (actor != null && user.getEmail().equalsIgnoreCase(actor.email())) {
            throw new IllegalArgumentException("현재 로그인된 본인 계정은 삭제할 수 없습니다.");
        }
        if (user.isAdmin() && user.isEnabled()
                && allowedUserRepository.countByRoleAndEnabledTrue(AllowedUser.ROLE_ADMIN) <= 1) {
            throw new IllegalArgumentException("마지막 활성 관리자(ADMIN) 계정은 삭제할 수 없습니다.");
        }
        allowedUserRepository.delete(user);
    }
}
