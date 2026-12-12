package com.eventbooking.config;

import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;

/** Strongly typed view of the {@code app.*} settings in application.properties. */
@ConfigurationProperties(prefix = "app")
public record AppProperties(Jwt jwt, Security security, Cors cors, Admin admin) {

    public record Jwt(String secret, long expiresMinutes) {}

    public record Security(int bcryptStrength) {}

    public record Cors(List<String> allowedOrigins) {}

    public record Admin(String email, String password, String name) {

        public boolean isConfigured() {
            return email != null && !email.isBlank() && password != null && !password.isBlank();
        }
    }
}
