package com.aimsp.intelligence.domain.auth;

import com.aimsp.intelligence.dto.AuthDto;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * 관리자(ADMIN) 전용 허가 사용자(Allowlist) 관리 API.
 */
@RestController
@RequestMapping("/api/admin/users")
@RequiredArgsConstructor
public class AllowedUserController {

    private final AllowedUserService allowedUserService;

    @GetMapping
    public ResponseEntity<List<AuthDto.AllowedUserResponse>> listUsers() {
        return ResponseEntity.ok(allowedUserService.listUsers());
    }

    @PostMapping
    public ResponseEntity<AuthDto.AllowedUserResponse> createUser(
            @Valid @RequestBody AuthDto.CreateAllowedUserRequest request,
            HttpServletRequest httpRequest
    ) {
        AuthPrincipal actor = (AuthPrincipal) httpRequest.getAttribute(AuthPrincipal.REQUEST_ATTR);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(allowedUserService.createUser(request, actor));
    }

    @PutMapping("/{id}")
    public ResponseEntity<AuthDto.AllowedUserResponse> updateUser(
            @PathVariable Long id,
            @Valid @RequestBody AuthDto.UpdateAllowedUserRequest request,
            HttpServletRequest httpRequest
    ) {
        AuthPrincipal actor = (AuthPrincipal) httpRequest.getAttribute(AuthPrincipal.REQUEST_ATTR);
        return ResponseEntity.ok(allowedUserService.updateUser(id, request, actor));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteUser(
            @PathVariable Long id,
            HttpServletRequest httpRequest
    ) {
        AuthPrincipal actor = (AuthPrincipal) httpRequest.getAttribute(AuthPrincipal.REQUEST_ATTR);
        allowedUserService.deleteUser(id, actor);
        return ResponseEntity.noContent().build();
    }
}
