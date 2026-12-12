package com.eventbooking;

import static org.springframework.http.HttpMethod.DELETE;
import static org.springframework.http.HttpMethod.GET;
import static org.springframework.http.HttpMethod.POST;
import static org.springframework.http.HttpMethod.PUT;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.eventbooking.support.IntegrationTest;
import java.time.Duration;
import java.util.Map;
import java.util.stream.Stream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;

class EventControllerTest extends IntegrationTest {

    private String admin;
    private String user;

    @BeforeEach
    void tokens() throws Exception {
        admin = adminToken();
        user = registerUser("user@example.com");
    }

    @Nested
    class CreateEvent {

        @Test
        void adminCreatesEventWithAllFields() throws Exception {
            call(POST, "/api/events", eventPayload(Map.of("code", "rock-2030")), admin)
                    .andExpect(status().isCreated())
                    .andExpect(jsonPath("$.id").isNumber())
                    .andExpect(jsonPath("$.code").value("ROCK-2030"))
                    .andExpect(jsonPath("$.name").value("Rock Night"))
                    .andExpect(jsonPath("$.venue").value("Jawaharlal Nehru Stadium, Delhi"))
                    .andExpect(jsonPath("$.category").value("concert"))
                    .andExpect(jsonPath("$.startsAt").value("2030-03-01T14:00:00Z"))
                    .andExpect(jsonPath("$.ticketPrice").value(1499.5))
                    .andExpect(jsonPath("$.seatsAvailable").value(100));
        }

        @Test
        void requiresAuthentication() throws Exception {
            call(POST, "/api/events", eventPayload(Map.of()), null).andExpect(status().isUnauthorized());
        }

        @Test
        void requiresAdminRole() throws Exception {
            call(POST, "/api/events", eventPayload(Map.of()), user)
                    .andExpect(status().isForbidden())
                    .andExpect(jsonPath("$.error.message").value("Admin privileges are required"));
        }

        @Test
        void rejectsDuplicateEventCodeCaseInsensitively() throws Exception {
            createEvent(admin, Map.of("code", "ROCK-2030"));

            call(POST, "/api/events", eventPayload(Map.of("code", "rock-2030")), admin)
                    .andExpect(status().isConflict())
                    .andExpect(jsonPath("$.error.message").value("Event code 'ROCK-2030' already exists"));
        }

        static Stream<Arguments> invalidFields() {
            return Stream.of(
                    Arguments.of("code", ""),
                    Arguments.of("code", "has spaces"),
                    Arguments.of("name", ""),
                    Arguments.of("venue", ""),
                    Arguments.of("ticketPrice", "-1"),
                    Arguments.of("ticketPrice", "10.999"),
                    Arguments.of("seatsAvailable", -5));
        }

        @ParameterizedTest
        @MethodSource("invalidFields")
        void rejectsInvalidFieldsWithDetails(String field, Object value) throws Exception {
            call(POST, "/api/events", eventPayload(Map.of(field, value)), admin)
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.error.code").value("VALIDATION_ERROR"))
                    .andExpect(jsonPath("$.error.details[?(@.field == '" + field + "')]").isNotEmpty());
        }

        static Stream<Arguments> malformedFields() {
            return Stream.of(
                    Arguments.of("category", "opera-on-ice"),
                    Arguments.of("seatsAvailable", 2.5),
                    Arguments.of("startsAt", "2030-03-01T19:30:00"), // no UTC offset
                    Arguments.of("startsAt", "not-a-date"));
        }

        @ParameterizedTest
        @MethodSource("malformedFields")
        void rejectsMalformedValues(String field, Object value) throws Exception {
            call(POST, "/api/events", eventPayload(Map.of(field, value)), admin)
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.error.code").value("VALIDATION_ERROR"));
        }

        @Test
        void rejectsEventInThePast() throws Exception {
            call(POST, "/api/events", eventPayload(Map.of("startsAt", "2029-12-31T10:00:00Z")), admin)
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.error.message").value("startsAt: must be in the future"));
        }
    }

    @Nested
    class ListEvents {

        @Test
        void requiresAuthentication() throws Exception {
            call(GET, "/api/events", null, null).andExpect(status().isUnauthorized());
        }

        @Test
        void listsOnlyUpcomingEventsSortedByStartTime() throws Exception {
            createEvent(admin, Map.of("code", "LATER", "startsAt", "2030-06-01T10:00:00Z"));
            createEvent(admin, Map.of("code", "SOON", "startsAt", "2030-01-20T10:00:00Z"));
            createEvent(admin, Map.of("code", "PASSED", "startsAt", "2030-01-16T10:00:00Z"));

            clock.advance(Duration.ofDays(2)); // PASSED has now started
            String freshToken = loginUser("user@example.com"); // the old token has expired too

            call(GET, "/api/events", null, freshToken)
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.length()").value(2))
                    .andExpect(jsonPath("$[0].code").value("SOON"))
                    .andExpect(jsonPath("$[1].code").value("LATER"));
        }
    }

    @Nested
    class GetEvent {

        @Test
        void returnsEventById() throws Exception {
            long id = createEventId(admin, Map.of());

            call(GET, "/api/events/" + id, null, user)
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.id").value(id))
                    .andExpect(jsonPath("$.code").value("ROCK-2030"));
        }

        @Test
        void returns404ForUnknownEvent() throws Exception {
            call(GET, "/api/events/9999", null, user)
                    .andExpect(status().isNotFound())
                    .andExpect(jsonPath("$.error.code").value("NOT_FOUND"))
                    .andExpect(jsonPath("$.error.message").value("Event 9999 not found"));
        }

        @Test
        void rejectsNonNumericId() throws Exception {
            call(GET, "/api/events/abc", null, user)
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.error.code").value("VALIDATION_ERROR"));
        }
    }

    @Nested
    class UpdateEvent {

        @Test
        void adminUpdatesSelectedFieldsOnly() throws Exception {
            long id = createEventId(admin, Map.of());

            call(PUT, "/api/events/" + id, Map.of("name", "Rock Night Reloaded", "ticketPrice", "999"), admin)
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.name").value("Rock Night Reloaded"))
                    .andExpect(jsonPath("$.ticketPrice").value(999.0))
                    .andExpect(jsonPath("$.venue").value("Jawaharlal Nehru Stadium, Delhi"))
                    .andExpect(jsonPath("$.seatsAvailable").value(100));
        }

        @Test
        void requiresAdminRole() throws Exception {
            long id = createEventId(admin, Map.of());

            call(PUT, "/api/events/" + id, Map.of("name", "X"), user).andExpect(status().isForbidden());
        }

        @Test
        void returns404ForUnknownEvent() throws Exception {
            call(PUT, "/api/events/9999", Map.of("name", "X"), admin)
                    .andExpect(status().isNotFound())
                    .andExpect(jsonPath("$.error.code").value("NOT_FOUND"));
        }

        @Test
        void rejectsCodeUsedByAnotherEvent() throws Exception {
            createEvent(admin, Map.of("code", "TAKEN"));
            long id = createEventId(admin, Map.of("code", "MINE"));

            call(PUT, "/api/events/" + id, Map.of("code", "taken"), admin)
                    .andExpect(status().isConflict())
                    .andExpect(jsonPath("$.error.message").value("Event code 'TAKEN' already exists"));
        }

        @Test
        void allowsKeepingItsOwnCode() throws Exception {
            long id = createEventId(admin, Map.of("code", "MINE"));

            call(PUT, "/api/events/" + id, Map.of("code", "MINE"), admin).andExpect(status().isOk());
        }

        @Test
        void rejectsMovingEventIntoThePast() throws Exception {
            long id = createEventId(admin, Map.of());

            call(PUT, "/api/events/" + id, Map.of("startsAt", "2020-01-01T00:00:00Z"), admin)
                    .andExpect(status().isBadRequest());
        }

        @Test
        void rejectsSeatChangesWhichMustGoThroughAddSeats() throws Exception {
            long id = createEventId(admin, Map.of());

            call(PUT, "/api/events/" + id, Map.of("seatsAvailable", 5000), admin)
                    .andExpect(status().isBadRequest());
        }

        @Test
        void rejectsEmptyUpdate() throws Exception {
            long id = createEventId(admin, Map.of());

            call(PUT, "/api/events/" + id, Map.of(), admin)
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.error.message").value("At least one field must be provided"));
        }
    }

    @Nested
    class DeleteEvent {

        @Test
        void adminDeletesEvent() throws Exception {
            long id = createEventId(admin, Map.of());

            call(DELETE, "/api/events/" + id, null, admin).andExpect(status().isNoContent());
            call(GET, "/api/events/" + id, null, admin).andExpect(status().isNotFound());
        }

        @Test
        void requiresAdminRole() throws Exception {
            long id = createEventId(admin, Map.of());

            call(DELETE, "/api/events/" + id, null, user).andExpect(status().isForbidden());
        }

        @Test
        void returns404ForUnknownEvent() throws Exception {
            call(DELETE, "/api/events/9999", null, admin)
                    .andExpect(status().isNotFound())
                    .andExpect(jsonPath("$.error.code").value("NOT_FOUND"));
        }

        @Test
        void freesTheEventCodeForReuse() throws Exception {
            long id = createEventId(admin, Map.of("code", "REUSE"));
            call(DELETE, "/api/events/" + id, null, admin).andExpect(status().isNoContent());

            call(POST, "/api/events", eventPayload(Map.of("code", "REUSE")), admin)
                    .andExpect(status().isCreated());
        }
    }
}
