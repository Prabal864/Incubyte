package com.eventbooking.domain;

import com.fasterxml.jackson.annotation.JsonValue;

public enum BookingStatus {
    CONFIRMED("confirmed"),
    CANCELLED("cancelled");

    private final String value;

    BookingStatus(String value) {
        this.value = value;
    }

    @JsonValue
    public String value() {
        return value;
    }
}
