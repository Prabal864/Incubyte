package com.eventbooking;

import static com.eventbooking.support.IntegrationTest.PASSWORD;
import static org.springframework.http.HttpMethod.GET;
import static org.springframework.http.HttpMethod.POST;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.eventbooking.support.IntegrationTest;
import java.time.Duration;
import java.util.Map;
import java.util.stream.Stream;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;

class AuthControllerTest extends IntegrationTest {

    @Nested
    class Register {

        @Test
        void createsUserAndReturnsTokenWithoutPassword() throws Exception {
            call(POST, "/api/auth/register", registration("alice@example.com", "Alice"), null)
                    .andExpect(status().isCreated())
                    .andExpect(jsonPath("$.tokenType").value("bearer"))
                    .andExpect(jsonPath("$.accessToken").isNotEmpty())
                    .andExpect(jsonPath("$.user.email").value("alice@example.com"))
                    .andExpect(jsonPath("$.user.name").value("Alice"))
                    .andExpect(jsonPath("$.user.role").value("user"))
                    .andExpect(jsonPath("$.user.password").doesNotExist())
                    .andExpect(jsonPath("$.user.passwordHash").doesNotExist());
        }

        @Test
        void trimsAndLowercasesEmail() throws Exception {
            call(POST, "/api/auth/register", registration("  Bob@Example.COM ", "Bob"), null)
                    .andExpect(status().isCreated())
                    .andExpect(jsonPath("$.user.email").value("bob@example.com"));
        }

        @Test
        void rejectsDuplicateEmailCaseInsensitively() throws Exception {
            registerUser("carol@example.com");

            call(POST, "/api/auth/register", registration("CAROL@example.com", "Carol"), null)
                    .andExpect(status().isConflict())
                    .andExpect(jsonPath("$.error.code").value("CONFLICT"))
                    .andExpect(jsonPath("$.error.message").value("Email is already registered"));
        }

        @Test
        void ignoresAttemptToSelfAssignAdminRole() throws Exception {
            Map<String, Object> body = Map.of(
                    "email", "sneaky@example.com", "password", PASSWORD, "name", "Sneaky", "role", "admin");

            call(POST, "/api/auth/register", body, null)
                    .andExpect(status().isCreated())
                    .andExpect(jsonPath("$.user.role").value("user"));
        }

        static Stream<Arguments> invalidPayloads() {
            return Stream.of(
                    Arguments.of(Map.of("email", "not-an-email", "password", PASSWORD, "name", "X"), "email"),
                    Arguments.of(Map.of("email", "a@example.com", "password", "short", "name", "X"), "password"),
                    Arguments.of(Map.of("email", "a@example.com", "password", "x".repeat(73), "name", "X"), "password"),
                    Arguments.of(Map.of("email", "a@example.com", "password", PASSWORD, "name", "   "), "name"),
                    Arguments.of(Map.of("email", "a@example.com", "password", PASSWORD), "name"));
        }

        @ParameterizedTest
        @MethodSource("invalidPayloads")
        void rejectsInvalidPayloadsWithFieldDetails(Map<String, Object> payload, String field) throws Exception {
            call(POST, "/api/auth/register", payload, null)
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.error.code").value("VALIDATION_ERROR"))
                    .andExpect(jsonPath("$.error.details[?(@.field == '" + field + "')]").isNotEmpty());
        }

        @Test
        void rejectsMultibytePasswordLongerThan72Bytes() throws Exception {
            // 40 characters x 2 bytes = 80 bytes, which bcrypt would silently truncate.
            Map<String, Object> body = Map.of("email", "u@example.com", "password", "é".repeat(40), "name", "U");

            call(POST, "/api/auth/register", body, null)
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.error.message").value("password: must be at most 72 bytes"));
        }
    }

    @Nested
    class Login {

        @Test
        void returnsTokenForValidCredentialsRegardlessOfEmailCase() throws Exception {
            registerUser("dave@example.com");

            call(POST, "/api/auth/login", Map.of("email", "DAVE@example.com", "password", PASSWORD), null)
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.accessToken").isNotEmpty())
                    .andExpect(jsonPath("$.user.email").value("dave@example.com"));
        }

        @Test
        void rejectsWrongPassword() throws Exception {
            registerUser("erin@example.com");

            call(POST, "/api/auth/login", Map.of("email", "erin@example.com", "password", "Wr0ng!Pass"), null)
                    .andExpect(status().isUnauthorized())
                    .andExpect(jsonPath("$.error.message").value("Invalid email or password"));
        }

        @Test
        void unknownEmailGetsTheSameErrorAsWrongPassword() throws Exception {
            call(POST, "/api/auth/login", Map.of("email", "ghost@example.com", "password", PASSWORD), null)
                    .andExpect(status().isUnauthorized())
                    .andExpect(jsonPath("$.error.message").value("Invalid email or password"));
        }

        @Test
        void seededAdminCanLogInWithAdminRole() throws Exception {
            call(POST, "/api/auth/login", Map.of("email", ADMIN_EMAIL, "password", ADMIN_PASSWORD), null)
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.user.role").value("admin"));
        }
    }

    @Nested
    class CurrentUser {

        @Test
        void returnsProfileForValidToken() throws Exception {
            String token = registerUser("frank@example.com");

            call(GET, "/api/auth/me", null, token)
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.email").value("frank@example.com"));
        }

        @Test
        void requiresToken() throws Exception {
            call(GET, "/api/auth/me", null, null)
                    .andExpect(status().isUnauthorized())
                    .andExpect(header().string("WWW-Authenticate", "Bearer"));
        }

        @Test
        void rejectsTamperedToken() throws Exception {
            String token = registerUser("gina@example.com");
            String tampered = token.substring(0, token.length() - 2) + "xx";

            call(GET, "/api/auth/me", null, tampered)
                    .andExpect(status().isUnauthorized())
                    .andExpect(jsonPath("$.error.message").value("Invalid authentication token"));
        }

        @Test
        void rejectsExpiredToken() throws Exception {
            String token = registerUser("hank@example.com");

            clock.advance(Duration.ofMinutes(61));

            call(GET, "/api/auth/me", null, token)
                    .andExpect(status().isUnauthorized())
                    .andExpect(jsonPath("$.error.message").value("Token has expired"));
        }

        @Test
        void rejectsTokenOfAUserThatNoLongerExists() throws Exception {
            String token = registerUser("ivy@example.com");
            resetState();

            call(GET, "/api/auth/me", null, token).andExpect(status().isUnauthorized());
        }
    }
}
