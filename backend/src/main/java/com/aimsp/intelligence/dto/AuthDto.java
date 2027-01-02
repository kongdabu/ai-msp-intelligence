package com.aimsp.intelligence.dto;

import com.aimsp.intelligence.domain.auth.AllowedUser;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.LocalDateTime;

/**
 * Google OAuth 인증 및 허가된 사용자 관리 DTO.
 */
public final class AuthDto {

    private AuthDto() {
    }

    public record GoogleLoginRequest(
            @NotBlank(message = "Google 인증 토큰(credential)이 필요합니다.")
            @Size(max = 8192, message = "인증 토큰 길이가 허용 범위를 초과했습니다.")
            String credential
    ) {
    }

    public record UserProfile(
            String email,
            String name,
            String role,
            String pictureUrl,
            String authType
    ) {
        public static UserProfile from(AllowedUser user, String authType) {
            return new UserProfile(
                    user.getEmail(),
                    user.getName(),
                    user.getRole(),
                    user.getPictureUrl(),
                    authType
            );
        }
    }

    public record AuthStatusResponse(
            String authMode,
            boolean authRequired,
            boolean authenticated,
            String googleClientId,
            UserProfile user
    ) {
    }

    public record CreateAllowedUserRequest(
            @NotBlank(message = "이메일은 필수입니다.")
            @Email(message = "올바른 이메일 형식이어야 합니다.")
            @Size(max = 255)
            String email,
            @Size(max = 120)
            String name,
            @Pattern(regexp = "^(ADMIN|MEMBER)$", message = "역할은 ADMIN 또는 MEMBER만 허용됩니다.")
            String role,
            Boolean enabled
    ) {
    }

    public record UpdateAllowedUserRequest(
            @Size(max = 120)
            String name,
            @Pattern(regexp = "^(ADMIN|MEMBER)$", message = "역할은 ADMIN 또는 MEMBER만 허용됩니다.")
            String role,
            Boolean enabled
    ) {
    }

    public record AllowedUserResponse(
            Long id,
            String email,
            String name,
            String role,
            boolean enabled,
            String pictureUrl,
            String createdBy,
            LocalDateTime createdAt,
            LocalDateTime lastLoginAt
    ) {
        public static AllowedUserResponse from(AllowedUser user) {
            return new AllowedUserResponse(
                    user.getId(),
                    user.getEmail(),
                    user.getName(),
                    user.getRole(),
                    user.isEnabled(),
                    user.getPictureUrl(),
                    user.getCreatedBy(),
                    user.getCreatedAt(),
                    user.getLastLoginAt()
            );
        }
    }
}
