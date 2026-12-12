package com.eventbooking.service;

import com.eventbooking.domain.Role;
import com.eventbooking.domain.User;
import com.eventbooking.exception.BadRequestException;
import com.eventbooking.exception.ConflictException;
import com.eventbooking.exception.UnauthorizedException;
import com.eventbooking.repository.UserRepository;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.util.Locale;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {

    /** bcrypt only uses the first 72 bytes of a password; longer input would be silently truncated. */
    static final int BCRYPT_MAX_BYTES = 72;
    private static final String INVALID_CREDENTIALS = "Invalid email or password";

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final Clock clock;
    /** Compared against when the email is unknown so both failure paths take similar time. */
    private final String dummyHash;

    public AuthService(UserRepository userRepository, PasswordEncoder passwordEncoder, Clock clock) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.clock = clock;
        this.dummyHash = passwordEncoder.encode("not-a-real-password");
    }

    @Transactional
    public User register(String email, String name, String password) {
        if (password.getBytes(StandardCharsets.UTF_8).length > BCRYPT_MAX_BYTES) {
            throw new BadRequestException("password: must be at most " + BCRYPT_MAX_BYTES + " bytes");
        }
        String normalizedEmail = normalize(email);
        if (userRepository.existsByEmail(normalizedEmail)) {
            throw new ConflictException("Email is already registered");
        }
        User user = new User(normalizedEmail, name, passwordEncoder.encode(password), Role.USER, clock.instant());
        try {
            // Flush now so a concurrent duplicate surfaces here rather than at commit time.
            return userRepository.saveAndFlush(user);
        } catch (DataIntegrityViolationException ex) {
            throw new ConflictException("Email is already registered");
        }
    }

    @Transactional(readOnly = true)
    public User authenticate(String email, String password) {
        User user = userRepository.findByEmail(normalize(email)).orElse(null);
        String hash = user != null ? user.getPasswordHash() : dummyHash;
        boolean matches = passwordEncoder.matches(password, hash);
        if (user == null || !matches) {
            throw new UnauthorizedException(INVALID_CREDENTIALS);
        }
        return user;
    }

    @Transactional(readOnly = true)
    public User getUser(long userId) {
        return userRepository.findById(userId)
                .orElseThrow(() -> new UnauthorizedException("Invalid authentication token"));
    }

    static String normalize(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }
}
