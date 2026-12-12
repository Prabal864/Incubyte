package com.eventbooking.service;

import com.eventbooking.domain.Booking;
import com.eventbooking.domain.BookingStatus;
import com.eventbooking.domain.Event;
import com.eventbooking.domain.User;
import com.eventbooking.exception.BadRequestException;
import com.eventbooking.exception.ConflictException;
import com.eventbooking.exception.ForbiddenException;
import com.eventbooking.exception.NotFoundException;
import com.eventbooking.repository.BookingRepository;
import com.eventbooking.repository.EventRepository;
import com.eventbooking.repository.UserRepository;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Booking and cancellation. Seat counts are only ever changed by single guarded UPDATE statements
 * (see {@link EventRepository}), never by read-modify-write on the entity, so concurrent requests
 * cannot oversell or double-return seats.
 */
@Service
public class BookingService {

    private final BookingRepository bookingRepository;
    private final EventRepository eventRepository;
    private final UserRepository userRepository;
    private final Clock clock;

    public BookingService(
            BookingRepository bookingRepository,
            EventRepository eventRepository,
            UserRepository userRepository,
            Clock clock) {
        this.bookingRepository = bookingRepository;
        this.eventRepository = eventRepository;
        this.userRepository = userRepository;
        this.clock = clock;
    }

    @Transactional
    public Booking book(long userId, long eventId, int tickets) {
        if (tickets < 1) {
            throw new BadRequestException("tickets: must be at least 1");
        }
        Instant now = clock.instant();
        if (!eventRepository.existsById(eventId)) {
            throw eventNotFound(eventId);
        }

        if (eventRepository.reserveSeats(eventId, tickets, now) == 0) {
            throw explainFailedReservation(eventId, now);
        }

        // Re-read after the bulk update so the booking references the current event state.
        Event event = eventRepository.findById(eventId).orElseThrow(() -> eventNotFound(eventId));
        User user = userRepository.getReferenceById(userId);
        return bookingRepository.save(new Booking(user, event, tickets, event.getTicketPrice(), now));
    }

    @Transactional(readOnly = true)
    public List<Booking> listForUser(long userId) {
        return bookingRepository.findAllByUserIdWithEvent(userId);
    }

    @Transactional
    public Booking cancel(long userId, long bookingId) {
        Instant now = clock.instant();
        Booking booking = bookingRepository.findByIdWithEvent(bookingId)
                .orElseThrow(() -> new NotFoundException("Booking " + bookingId + " not found"));

        if (!booking.getUser().getId().equals(userId)) {
            throw new ForbiddenException("You can only cancel your own bookings");
        }
        if (booking.getStatus() == BookingStatus.CANCELLED) {
            throw alreadyCancelled();
        }
        if (!booking.getEvent().getStartsAt().isAfter(now)) {
            throw new ConflictException("Event has already started; booking can no longer be cancelled");
        }

        long eventId = booking.getEvent().getId();
        int tickets = booking.getTickets();
        // Compare-and-set first: if a concurrent cancel won, this returns 0 and no seats are returned.
        if (bookingRepository.markCancelled(bookingId, now) == 0) {
            throw alreadyCancelled();
        }
        eventRepository.incrementSeats(eventId, tickets);

        return bookingRepository.findByIdWithEvent(bookingId)
                .orElseThrow(() -> new NotFoundException("Booking " + bookingId + " not found"));
    }

    private ConflictException explainFailedReservation(long eventId, Instant now) {
        Event event = eventRepository.findById(eventId).orElseThrow(() -> eventNotFound(eventId));
        if (!event.getStartsAt().isAfter(now)) {
            return new ConflictException("Event has already started");
        }
        int seats = event.getSeatsAvailable();
        if (seats == 0) {
            return new ConflictException("Event is sold out");
        }
        return new ConflictException("Only " + seats + (seats == 1 ? " seat" : " seats") + " available");
    }

    private static NotFoundException eventNotFound(long eventId) {
        return new NotFoundException("Event " + eventId + " not found");
    }

    private static ConflictException alreadyCancelled() {
        return new ConflictException("Booking is already cancelled");
    }
}
