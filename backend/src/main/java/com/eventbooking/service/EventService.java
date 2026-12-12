package com.eventbooking.service;

import com.eventbooking.domain.Event;
import com.eventbooking.dto.CreateEventRequest;
import com.eventbooking.dto.EventSearchCriteria;
import com.eventbooking.dto.UpdateEventRequest;
import com.eventbooking.exception.BadRequestException;
import com.eventbooking.exception.ConflictException;
import com.eventbooking.exception.NotFoundException;
import com.eventbooking.repository.BookingRepository;
import com.eventbooking.repository.EventRepository;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Locale;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class EventService {

    static final int MAX_TOTAL_SEATS = 1_000_000;
    private static final Sort UPCOMING_ORDER = Sort.by("startsAt", "id");

    private final EventRepository eventRepository;
    private final BookingRepository bookingRepository;
    private final Clock clock;

    public EventService(EventRepository eventRepository, BookingRepository bookingRepository, Clock clock) {
        this.eventRepository = eventRepository;
        this.bookingRepository = bookingRepository;
        this.clock = clock;
    }

    @Transactional
    public Event create(CreateEventRequest request) {
        Instant startsAt = request.startsAt().toInstant();
        requireFuture(startsAt);
        String code = normalizeCode(request.code());
        if (eventRepository.existsByCode(code)) {
            throw duplicateCode(code);
        }
        Event event = new Event(
                code,
                request.name(),
                request.venue(),
                request.category(),
                startsAt,
                toMoney(request.ticketPrice()),
                request.seatsAvailable(),
                clock.instant());
        try {
            // The unique index is the source of truth; the check above only gives a friendlier path.
            return eventRepository.saveAndFlush(event);
        } catch (DataIntegrityViolationException ex) {
            throw duplicateCode(code);
        }
    }

    @Transactional(readOnly = true)
    public Event get(long id) {
        return eventRepository.findById(id).orElseThrow(() -> new NotFoundException("Event " + id + " not found"));
    }

    @Transactional(readOnly = true)
    public List<Event> listUpcoming() {
        return eventRepository.findAll(EventSpecifications.startsAfter(clock.instant()), UPCOMING_ORDER);
    }

    @Transactional(readOnly = true)
    public List<Event> search(EventSearchCriteria criteria) {
        validate(criteria);
        Specification<Event> spec = EventSpecifications.startsAfter(clock.instant());
        if (hasText(criteria.name())) {
            spec = spec.and(EventSpecifications.nameContains(criteria.name().trim()));
        }
        if (hasText(criteria.venue())) {
            spec = spec.and(EventSpecifications.venueContains(criteria.venue().trim()));
        }
        if (criteria.category() != null) {
            spec = spec.and(EventSpecifications.hasCategory(criteria.category()));
        }
        if (criteria.dateFrom() != null) {
            spec = spec.and(EventSpecifications.startsAtOrAfter(startOfDay(criteria.dateFrom())));
        }
        if (criteria.dateTo() != null) {
            // Inclusive of the whole dateTo day.
            spec = spec.and(EventSpecifications.startsBefore(startOfDay(criteria.dateTo().plusDays(1))));
        }
        if (criteria.minPrice() != null) {
            spec = spec.and(EventSpecifications.priceAtLeast(criteria.minPrice()));
        }
        if (criteria.maxPrice() != null) {
            spec = spec.and(EventSpecifications.priceAtMost(criteria.maxPrice()));
        }
        return eventRepository.findAll(spec, UPCOMING_ORDER);
    }

    @Transactional
    public Event update(long id, UpdateEventRequest request) {
        if (!request.hasChanges()) {
            throw new BadRequestException("At least one field must be provided");
        }
        Event event = get(id);
        if (request.startsAt() != null) {
            Instant startsAt = request.startsAt().toInstant();
            requireFuture(startsAt);
            event.setStartsAt(startsAt);
        }
        if (request.code() != null) {
            String code = normalizeCode(request.code());
            if (!code.equals(event.getCode())) {
                if (eventRepository.existsByCodeAndIdNot(code, id)) {
                    throw duplicateCode(code);
                }
                event.setCode(code);
            }
        }
        if (request.name() != null) {
            event.setName(request.name());
        }
        if (request.venue() != null) {
            event.setVenue(request.venue());
        }
        if (request.category() != null) {
            event.setCategory(request.category());
        }
        if (request.ticketPrice() != null) {
            event.setTicketPrice(toMoney(request.ticketPrice()));
        }
        try {
            return eventRepository.saveAndFlush(event);
        } catch (DataIntegrityViolationException ex) {
            throw duplicateCode(event.getCode());
        }
    }

    /** Adds capacity with a single atomic UPDATE so it cannot clash with concurrent bookings. */
    @Transactional
    public Event addSeats(long id, int seats) {
        Event event = get(id);
        if ((long) event.getSeatsAvailable() + seats > MAX_TOTAL_SEATS) {
            throw new BadRequestException("seats: total seats cannot exceed " + MAX_TOTAL_SEATS);
        }
        eventRepository.incrementSeats(id, seats);
        return get(id);
    }

    /** Events with bookings are kept so customers' booking history is never silently lost. */
    @Transactional
    public void delete(long id) {
        Event event = get(id);
        if (bookingRepository.existsByEventId(id)) {
            throw new ConflictException("Event has bookings and cannot be deleted");
        }
        eventRepository.delete(event);
    }

    // ----- internals -----

    private void requireFuture(Instant startsAt) {
        if (!startsAt.isAfter(clock.instant())) {
            throw new BadRequestException("startsAt: must be in the future");
        }
    }

    private static void validate(EventSearchCriteria criteria) {
        if (criteria.minPrice() != null && criteria.minPrice().signum() < 0) {
            throw new BadRequestException("minPrice: must not be negative");
        }
        if (criteria.maxPrice() != null && criteria.maxPrice().signum() < 0) {
            throw new BadRequestException("maxPrice: must not be negative");
        }
        if (criteria.minPrice() != null
                && criteria.maxPrice() != null
                && criteria.minPrice().compareTo(criteria.maxPrice()) > 0) {
            throw new BadRequestException("minPrice: must be less than or equal to maxPrice");
        }
        if (criteria.dateFrom() != null && criteria.dateTo() != null && criteria.dateFrom().isAfter(criteria.dateTo())) {
            throw new BadRequestException("dateFrom: must be on or before dateTo");
        }
    }

    private static Instant startOfDay(LocalDate day) {
        return day.atStartOfDay(ZoneOffset.UTC).toInstant();
    }

    private static boolean hasText(String value) {
        return value != null && !value.isBlank();
    }

    private static String normalizeCode(String code) {
        return code.trim().toUpperCase(Locale.ROOT);
    }

    /** Request validation already limits input to two decimals, so this never rounds. */
    private static BigDecimal toMoney(BigDecimal amount) {
        return amount.setScale(2, RoundingMode.UNNECESSARY);
    }

    private static ConflictException duplicateCode(String code) {
        return new ConflictException("Event code '" + code + "' already exists");
    }
}
