package com.aimsp.intelligence.domain.auth;

/**
 * HTTP 요청 컨텍스트에 저장되는 인증 주체 정보.
 */
public record AuthPrincipal(
        String email,
        String name,
        String role,
        String pictureUrl,
        String authType
) {
    public static final String REQUEST_ATTR = "aimsp.auth.principal";
    public static final String AUTH_TYPE_SESSION = "SESSION";
    public static final String AUTH_TYPE_API_TOKEN = "API_TOKEN";
    public static final String AUTH_TYPE_LOCAL_DEV = "LOCAL_DEV";

    public boolean isAdmin() {
        return AllowedUser.ROLE_ADMIN.equalsIgnoreCase(role);
    }
}
