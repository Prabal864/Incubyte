package com.eventbooking.dto;

import com.eventbooking.domain.Event;
import com.eventbooking.domain.EventCategory;
import java.math.BigDecimal;
import java.time.Instant;

public record EventResponse(
        Long id,
        String code,
        String name,
        String venue,
        EventCategory category,
        Instant startsAt,
        BigDecimal ticketPrice,
        int seatsAvailable) {

    public static EventResponse from(Event event) {
        return new EventResponse(
                event.getId(),
                event.getCode(),
                event.getName(),
                event.getVenue(),
                event.getCategory(),
                event.getStartsAt(),
                event.getTicketPrice(),
                event.getSeatsAvailable());
    }
}
