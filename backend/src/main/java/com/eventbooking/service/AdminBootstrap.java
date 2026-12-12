package com.eventbooking.service;

import com.eventbooking.config.AppProperties;
import com.eventbooking.domain.Role;
import com.eventbooking.domain.User;
import com.eventbooking.repository.UserRepository;
import java.time.Clock;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Seeds the first admin from configuration on startup. Idempotent: an existing account with the
 * same email is never modified, so a password change made later is not overwritten.
 */
@Component
public class AdminBootstrap implements ApplicationRunner {

    private final AppProperties properties;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final Clock clock;

    public AdminBootstrap(
            AppProperties properties, UserRepository userRepository, PasswordEncoder passwordEncoder, Clock clock) {
        this.properties = properties;
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.clock = clock;
    }

    @Override
    public void run(ApplicationArguments args) {
        ensureAdmin();
    }

    @Transactional
    public void ensureAdmin() {
        AppProperties.Admin admin = properties.admin();
        if (!admin.isConfigured()) {
            return;
        }
        String email = AuthService.normalize(admin.email());
        if (userRepository.existsByEmail(email)) {
            return;
        }
        String name = admin.name() == null || admin.name().isBlank() ? "Admin" : admin.name();
        userRepository.save(new User(email, name, passwordEncoder.encode(admin.password()), Role.ADMIN, clock.instant()));
    }
}
