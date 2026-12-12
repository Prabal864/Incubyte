package com.eventbooking.dto;

import com.fasterxml.jackson.annotation.JsonCreator;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

public record AddSeatsRequest(@NotNull @Min(1) @Max(1_000_000) Integer seats) {

    /** Single-component records are bound by property name, not as a bare number. */
    @JsonCreator(mode = JsonCreator.Mode.PROPERTIES)
    public AddSeatsRequest {}
}
