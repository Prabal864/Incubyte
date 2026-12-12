package com.eventbooking.dto;

import com.eventbooking.domain.Booking;
import com.eventbooking.domain.BookingStatus;
import com.eventbooking.domain.EventCategory;
import java.math.BigDecimal;
import java.time.Instant;

/**
 * {@code cancellable} tells clients whether the Cancel action is currently allowed, so they do not
 * have to re-implement the rule (confirmed and event not yet started).
 */
public record BookingResponse(
        Long id,
        EventSummary event,
        int tickets,
        BigDecimal unitPrice,
        BigDecimal totalPrice,
        Instant bookedAt,
        BookingStatus status,
        Instant cancelledAt,
        boolean cancellable) {

    public record EventSummary(
            Long id, String code, String name, String venue, EventCategory category, Instant startsAt) {}

    public static BookingResponse from(Booking booking, Instant now) {
        var event = booking.getEvent();
        boolean cancellable =
                booking.getStatus() == BookingStatus.CONFIRMED && event.getStartsAt().isAfter(now);
        return new BookingResponse(
                booking.getId(),
                new EventSummary(
                        event.getId(),
                        event.getCode(),
                        event.getName(),
                        event.getVenue(),
                        event.getCategory(),
                        event.getStartsAt()),
                booking.getTickets(),
                booking.getUnitPrice(),
                booking.getTotalPrice(),
                booking.getBookedAt(),
                booking.getStatus(),
                booking.getCancelledAt(),
                cancellable);
    }
}
