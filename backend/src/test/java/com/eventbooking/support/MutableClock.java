package com.eventbooking.support;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;

/** Test clock that starts at a fixed instant and can be moved forward. */
public class MutableClock extends Clock {

    public static final Instant DEFAULT_NOW = Instant.parse("2030-01-15T12:00:00Z");

    private volatile Instant now = DEFAULT_NOW;

    public void advance(Duration duration) {
        now = now.plus(duration);
    }

    public void reset() {
        now = DEFAULT_NOW;
    }

    @Override
    public ZoneId getZone() {
        return ZoneOffset.UTC;
    }

    @Override
    public Clock withZone(ZoneId zone) {
        return this;
    }

    @Override
    public Instant instant() {
        return now;
    }
}
