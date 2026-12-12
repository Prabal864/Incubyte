package com.eventbooking.dto;

import com.eventbooking.domain.EventCategory;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.OffsetDateTime;

/** {@code startsAt} must carry a UTC offset (e.g. "+05:30" or "Z"); naive timestamps are rejected. */
public record CreateEventRequest(
        @NotBlank
                @Pattern(
                        regexp = "^[A-Za-z0-9][A-Za-z0-9_-]{0,31}$",
                        message = "must be 1-32 letters, digits, '-' or '_'")
                String code,
        @NotBlank @Size(max = 200) String name,
        @NotBlank @Size(max = 200) String venue,
        @NotNull EventCategory category,
        @NotNull OffsetDateTime startsAt,
        @NotNull @DecimalMin("0.00") @Digits(integer = 8, fraction = 2) BigDecimal ticketPrice,
        @NotNull @Min(0) @Max(1_000_000) Integer seatsAvailable) {

    public CreateEventRequest {
        code = code == null ? null : code.trim();
        name = name == null ? null : name.trim();
        venue = venue == null ? null : venue.trim();
    }
}
