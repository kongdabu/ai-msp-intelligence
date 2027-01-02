package com.aimsp.intelligence.domain.auth;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.Arrays;
import java.util.Locale;

/**
 * 운영 배포 시 환경변수(AUTH_BOOTSTRAP_ADMIN_EMAILS, AUTH_BOOTSTRAP_MEMBER_EMAILS)에 지정된
 * 초기 허가 사용자를 allowed_users 테이블에 멱등하게 자동 등록한다.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class AllowedUserBootstrap implements ApplicationRunner {

    private final AllowedUserRepository allowedUserRepository;

    @Value("${app.auth.bootstrap-admin-emails:}")
    private String bootstrapAdminEmails;

    @Value("${app.auth.bootstrap-member-emails:}")
    private String bootstrapMemberEmails;

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        int adminAdded = seedUsers(bootstrapAdminEmails, AllowedUser.ROLE_ADMIN);
        int memberAdded = seedUsers(bootstrapMemberEmails, AllowedUser.ROLE_MEMBER);
        if (adminAdded > 0 || memberAdded > 0) {
            log.info("초기 허가 사용자 부트스트랩 완료: ADMIN={}명, MEMBER={}명 추가", adminAdded, memberAdded);
        }
    }

    int seedUsers(String rawEmails, String role) {
        if (rawEmails == null || rawEmails.isBlank()) {
            return 0;
        }
        int added = 0;
        for (String token : Arrays.asList(rawEmails.split(","))) {
            String email = token.trim().toLowerCase(Locale.ROOT);
            if (email.isBlank() || !email.contains("@")) {
                continue;
            }
            if (allowedUserRepository.existsByEmailIgnoreCase(email)) {
                continue;
            }
            AllowedUser user = new AllowedUser();
            user.setEmail(email);
            user.setName(email.substring(0, email.indexOf('@')));
            user.setRole(role);
            user.setEnabled(true);
            user.setCreatedBy("SYSTEM_BOOTSTRAP");
            allowedUserRepository.save(user);
            added++;
        }
        return added;
    }
}
