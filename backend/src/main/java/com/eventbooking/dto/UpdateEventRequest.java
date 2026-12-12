package com.eventbooking.dto;

import com.eventbooking.domain.EventCategory;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.OffsetDateTime;

/**
 * Partial update: only non-null fields change. Seats are deliberately absent (and unknown fields are
 * rejected), so capacity can only change through the atomic add-seats endpoint.
 */
public record UpdateEventRequest(
        @Pattern(regexp = "^[A-Za-z0-9][A-Za-z0-9_-]{0,31}$", message = "must be 1-32 letters, digits, '-' or '_'")
                String code,
        @Size(min = 1, max = 200) String name,
        @Size(min = 1, max = 200) String venue,
        EventCategory category,
        OffsetDateTime startsAt,
        @DecimalMin("0.00") @Digits(integer = 8, fraction = 2) BigDecimal ticketPrice) {

    public UpdateEventRequest {
        code = code == null ? null : code.trim();
        name = name == null ? null : name.trim();
        venue = venue == null ? null : venue.trim();
    }

    public boolean hasChanges() {
        return code != null
                || name != null
                || venue != null
                || category != null
                || startsAt != null
                || ticketPrice != null;
    }
}
