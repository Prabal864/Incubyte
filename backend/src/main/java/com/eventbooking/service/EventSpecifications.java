package com.eventbooking.service;

import com.eventbooking.domain.Event;
import com.eventbooking.domain.EventCategory;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.Locale;
import org.springframework.data.jpa.domain.Specification;

/** Composable query fragments for event search. */
final class EventSpecifications {

    private static final char ESCAPE = '\\';

    private EventSpecifications() {}

    static Specification<Event> startsAfter(Instant instant) {
        return (root, query, cb) -> cb.greaterThan(root.<Instant>get("startsAt"), instant);
    }

    static Specification<Event> startsAtOrAfter(Instant instant) {
        return (root, query, cb) -> cb.greaterThanOrEqualTo(root.<Instant>get("startsAt"), instant);
    }

    static Specification<Event> startsBefore(Instant instant) {
        return (root, query, cb) -> cb.lessThan(root.<Instant>get("startsAt"), instant);
    }

    static Specification<Event> nameContains(String term) {
        return (root, query, cb) -> cb.like(cb.lower(root.<String>get("name")), containsPattern(term), ESCAPE);
    }

    static Specification<Event> venueContains(String term) {
        return (root, query, cb) -> cb.like(cb.lower(root.<String>get("venue")), containsPattern(term), ESCAPE);
    }

    static Specification<Event> hasCategory(EventCategory category) {
        return (root, query, cb) -> cb.equal(root.get("category"), category);
    }

    static Specification<Event> priceAtLeast(BigDecimal price) {
        return (root, query, cb) -> cb.greaterThanOrEqualTo(root.<BigDecimal>get("ticketPrice"), price);
    }

    static Specification<Event> priceAtMost(BigDecimal price) {
        return (root, query, cb) -> cb.lessThanOrEqualTo(root.<BigDecimal>get("ticketPrice"), price);
    }

    /** Builds a LIKE pattern that matches the user's text literally (no accidental wildcards). */
    private static String containsPattern(String term) {
        String escaped = term.toLowerCase(Locale.ROOT)
                .replace("\\", "\\\\")
                .replace("%", "\\%")
                .replace("_", "\\_");
        return "%" + escaped + "%";
    }
}
