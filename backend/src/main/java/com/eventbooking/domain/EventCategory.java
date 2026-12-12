package com.eventbooking.domain;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;

public enum EventCategory {
    CONCERT("concert"),
    CONFERENCE("conference"),
    SPORTS("sports"),
    THEATRE("theatre"),
    COMEDY("comedy"),
    OTHER("other");

    private final String value;

    EventCategory(String value) {
        this.value = value;
    }

    @JsonValue
    public String value() {
        return value;
    }

    /** Case-insensitive lookup used for JSON bodies and query parameters. */
    @JsonCreator
    public static EventCategory fromValue(String raw) {
        if (raw != null) {
            for (EventCategory category : values()) {
                if (category.value.equalsIgnoreCase(raw.trim())) {
                    return category;
                }
            }
        }
        throw new IllegalArgumentException("Unknown event category: " + raw);
    }
}
