package com.eventbooking;

import static org.assertj.core.api.Assertions.assertThat;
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

class BookingControllerTest extends IntegrationTest {

    private String admin;
    private String alice;
    private long eventId;

    @BeforeEach
    void seed() throws Exception {
        admin = adminToken();
        alice = registerUser("alice@example.com");
        eventId = createEventId(admin, Map.of("code", "ROCK", "ticketPrice", "1500", "seatsAvailable", 10));
    }

    @Nested
    class Book {

        @Test
        void storesTheBookingAndDecreasesSeats() throws Exception {
            bookTickets(alice, eventId, 3)
                    .andExpect(status().isCreated())
                    .andExpect(jsonPath("$.id").isNumber())
                    .andExpect(jsonPath("$.event.id").value(eventId))
                    .andExpect(jsonPath("$.event.code").value("ROCK"))
                    .andExpect(jsonPath("$.tickets").value(3))
                    .andExpect(jsonPath("$.unitPrice").value(1500.0))
                    .andExpect(jsonPath("$.totalPrice").value(4500.0))
                    .andExpect(jsonPath("$.bookedAt").value("2030-01-15T12:00:00Z"))
                    .andExpect(jsonPath("$.status").value("confirmed"))
                    .andExpect(jsonPath("$.cancelledAt").doesNotExist())
                    .andExpect(jsonPath("$.cancellable").value(true));

            assertThat(seatsAvailable(eventId)).isEqualTo(7);
        }

        @Test
        void allowsBookingEveryRemainingSeat() throws Exception {
            bookTickets(alice, eventId, 10).andExpect(status().isCreated());

            assertThat(seatsAvailable(eventId)).isZero();
        }

        @Test
        void requiresAuthentication() throws Exception {
            bookTickets(null, eventId, 1).andExpect(status().isUnauthorized());
        }

        @Test
        void returns404ForUnknownEvent() throws Exception {
            bookTickets(alice, 9999, 1)
                    .andExpect(status().isNotFound())
                    .andExpect(jsonPath("$.error.message").value("Event 9999 not found"));
        }

        static Stream<Arguments> invalidTicketCounts() {
            return Stream.of(Arguments.of(0), Arguments.of(-1));
        }

        @ParameterizedTest
        @MethodSource("invalidTicketCounts")
        void rejectsTicketCountBelowOneAndLeavesSeatsUntouched(int tickets) throws Exception {
            bookTickets(alice, eventId, tickets)
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.error.code").value("VALIDATION_ERROR"))
                    .andExpect(jsonPath("$.error.details[?(@.field == 'tickets')]").isNotEmpty());

            assertThat(seatsAvailable(eventId)).isEqualTo(10);
        }

        static Stream<Arguments> malformedTicketCounts() {
            return Stream.of(Arguments.of(2.5), Arguments.of("two"));
        }

        @ParameterizedTest
        @MethodSource("malformedTicketCounts")
        void rejectsNonWholeNumbersAndLeavesSeatsUntouched(Object tickets) throws Exception {
            bookTickets(alice, eventId, tickets)
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.error.code").value("VALIDATION_ERROR"));

            assertThat(seatsAvailable(eventId)).isEqualTo(10);
        }

        @Test
        void rejectsMissingTicketCount() throws Exception {
            call(POST, "/api/events/" + eventId + "/book", Map.of(), alice)
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.error.details[?(@.field == 'tickets')]").isNotEmpty());
        }

        @Test
        void rejectsMoreTicketsThanSeatsAndLeavesSeatsUntouched() throws Exception {
            bookTickets(alice, eventId, 11)
                    .andExpect(status().isConflict())
                    .andExpect(jsonPath("$.error.message").value("Only 10 seats available"));

            assertThat(seatsAvailable(eventId)).isEqualTo(10);
        }

        @Test
        void rejectsBookingASoldOutEvent() throws Exception {
            bookTickets(alice, eventId, 10).andExpect(status().isCreated());

            bookTickets(alice, eventId, 1)
                    .andExpect(status().isConflict())
                    .andExpect(jsonPath("$.error.message").value("Event is sold out"));
        }

        @Test
        void rejectsBookingAnEventThatHasAlreadyStarted() throws Exception {
            long soon = createEventId(admin, Map.of("code", "SOON", "startsAt", "2030-01-20T10:00:00Z", "seatsAvailable", 10));
            clock.advance(Duration.ofDays(6)); // 2030-01-21
            String freshToken = loginUser("alice@example.com");

            bookTickets(freshToken, soon, 1)
                    .andExpect(status().isConflict())
                    .andExpect(jsonPath("$.error.message").value("Event has already started"));

            assertThat(seatsAvailable(soon)).isEqualTo(10);
        }

        @Test
        void keepsThePriceFromTheMomentOfBooking() throws Exception {
            bookTickets(alice, eventId, 2).andExpect(status().isCreated());

            call(PUT, "/api/events/" + eventId, Map.of("ticketPrice", "2000"), admin).andExpect(status().isOk());

            call(GET, "/api/bookings/me", null, alice)
                    .andExpect(jsonPath("$[0].unitPrice").value(1500.0))
                    .andExpect(jsonPath("$[0].totalPrice").value(3000.0));
        }
    }

    @Nested
    class MyBookings {

        @Test
        void requiresAuthentication() throws Exception {
            call(GET, "/api/bookings/me", null, null).andExpect(status().isUnauthorized());
        }

        @Test
        void isEmptyForAUserWithoutBookings() throws Exception {
            call(GET, "/api/bookings/me", null, alice)
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.length()").value(0));
        }

        @Test
        void listsOnlyTheCallersBookingsNewestFirst() throws Exception {
            long second = createEventId(admin, Map.of("code", "JAZZ"));
            String bob = registerUser("bob@example.com");

            bookTickets(alice, eventId, 1).andExpect(status().isCreated());
            clock.advance(Duration.ofMinutes(1));
            bookTickets(alice, second, 2).andExpect(status().isCreated());
            bookTickets(bob, eventId, 4).andExpect(status().isCreated());

            call(GET, "/api/bookings/me", null, alice)
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.length()").value(2))
                    .andExpect(jsonPath("$[0].event.code").value("JAZZ"))
                    .andExpect(jsonPath("$[0].tickets").value(2))
                    .andExpect(jsonPath("$[1].event.code").value("ROCK"));
            call(GET, "/api/bookings/me", null, bob)
                    .andExpect(jsonPath("$.length()").value(1))
                    .andExpect(jsonPath("$[0].tickets").value(4));
        }
    }

    @Nested
    class Cancel {

        private long bookingId() throws Exception {
            return Long.parseLong(read(bookTickets(alice, eventId, 3), "$.id"));
        }

        @Test
        void marksTheBookingCancelledAndReturnsItsSeats() throws Exception {
            long bookingId = bookingId();
            assertThat(seatsAvailable(eventId)).isEqualTo(7);

            call(POST, "/api/bookings/" + bookingId + "/cancel", null, alice)
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.status").value("cancelled"))
                    .andExpect(jsonPath("$.cancelledAt").value("2030-01-15T12:00:00Z"))
                    .andExpect(jsonPath("$.cancellable").value(false));

            assertThat(seatsAvailable(eventId)).isEqualTo(10);
        }

        @Test
        void onlyTheOwnerMayCancel() throws Exception {
            long bookingId = bookingId();
            String mallory = registerUser("mallory@example.com");

            call(POST, "/api/bookings/" + bookingId + "/cancel", null, mallory)
                    .andExpect(status().isForbidden())
                    .andExpect(jsonPath("$.error.code").value("FORBIDDEN"));
            call(POST, "/api/bookings/" + bookingId + "/cancel", null, admin)
                    .andExpect(status().isForbidden());

            assertThat(seatsAvailable(eventId)).isEqualTo(7);
            call(GET, "/api/bookings/me", null, alice).andExpect(jsonPath("$[0].status").value("confirmed"));
        }

        @Test
        void cannotBeCancelledTwiceAndSeatsAreReturnedOnlyOnce() throws Exception {
            long bookingId = bookingId();
            call(POST, "/api/bookings/" + bookingId + "/cancel", null, alice).andExpect(status().isOk());

            call(POST, "/api/bookings/" + bookingId + "/cancel", null, alice)
                    .andExpect(status().isConflict())
                    .andExpect(jsonPath("$.error.message").value("Booking is already cancelled"));

            assertThat(seatsAvailable(eventId)).isEqualTo(10);
        }

        @Test
        void cannotBeCancelledOnceTheEventHasStarted() throws Exception {
            long soon = createEventId(admin, Map.of("code", "SOON", "startsAt", "2030-01-20T10:00:00Z", "seatsAvailable", 10));
            long bookingId = Long.parseLong(read(bookTickets(alice, soon, 2), "$.id"));
            clock.advance(Duration.ofDays(6));
            String freshToken = loginUser("alice@example.com");

            call(POST, "/api/bookings/" + bookingId + "/cancel", null, freshToken)
                    .andExpect(status().isConflict())
                    .andExpect(jsonPath("$.error.message")
                            .value("Event has already started; booking can no longer be cancelled"));

            assertThat(seatsAvailable(soon)).isEqualTo(8);
            call(GET, "/api/bookings/me", null, freshToken)
                    .andExpect(jsonPath("$[0].status").value("confirmed"))
                    .andExpect(jsonPath("$[0].cancellable").value(false));
        }

        @Test
        void returns404ForUnknownBooking() throws Exception {
            call(POST, "/api/bookings/9999/cancel", null, alice)
                    .andExpect(status().isNotFound())
                    .andExpect(jsonPath("$.error.message").value("Booking 9999 not found"));
        }

        @Test
        void requiresAuthentication() throws Exception {
            call(POST, "/api/bookings/1/cancel", null, null).andExpect(status().isUnauthorized());
        }
    }

    @Nested
    class AddSeats {

        @Test
        void adminAddsSeats() throws Exception {
            call(POST, "/api/events/" + eventId + "/add-seats", Map.of("seats", 50), admin)
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.seatsAvailable").value(60));
        }

        @Test
        void soldOutEventCanBeBookedAgainAfterAddingSeats() throws Exception {
            bookTickets(alice, eventId, 10).andExpect(status().isCreated());
            call(POST, "/api/events/" + eventId + "/add-seats", Map.of("seats", 5), admin).andExpect(status().isOk());

            bookTickets(alice, eventId, 5).andExpect(status().isCreated());
        }

        @Test
        void requiresAdminRole() throws Exception {
            call(POST, "/api/events/" + eventId + "/add-seats", Map.of("seats", 5), alice)
                    .andExpect(status().isForbidden());
            call(POST, "/api/events/" + eventId + "/add-seats", Map.of("seats", 5), null)
                    .andExpect(status().isUnauthorized());
        }

        static Stream<Arguments> invalidBodies() {
            return Stream.of(
                    Arguments.of(Map.of("seats", 0)),
                    Arguments.of(Map.of("seats", -5)),
                    Arguments.of(Map.of()));
        }

        @ParameterizedTest
        @MethodSource("invalidBodies")
        void rejectsInvalidSeatCounts(Map<String, Object> body) throws Exception {
            call(POST, "/api/events/" + eventId + "/add-seats", body, admin)
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.error.details[?(@.field == 'seats')]").isNotEmpty());

            assertThat(seatsAvailable(eventId)).isEqualTo(10);
        }

        @Test
        void rejectsTotalsAboveTheCapacityLimit() throws Exception {
            call(POST, "/api/events/" + eventId + "/add-seats", Map.of("seats", 1_000_000), admin)
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.error.message").value("seats: total seats cannot exceed 1000000"));
        }

        @Test
        void returns404ForUnknownEvent() throws Exception {
            call(POST, "/api/events/9999/add-seats", Map.of("seats", 5), admin)
                    .andExpect(status().isNotFound());
        }
    }

    @Nested
    class DeleteEventWithBookings {

        @Test
        void isRejectedSoBookingHistoryIsNeverLost() throws Exception {
            bookTickets(alice, eventId, 1).andExpect(status().isCreated());

            call(DELETE, "/api/events/" + eventId, null, admin)
                    .andExpect(status().isConflict())
                    .andExpect(jsonPath("$.error.message").value("Event has bookings and cannot be deleted"));

            call(GET, "/api/events/" + eventId, null, admin).andExpect(status().isOk());
        }
    }
}
