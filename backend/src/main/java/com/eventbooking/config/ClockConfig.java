package com.eventbooking.config;

import java.time.Clock;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * All time-dependent rules (past events, token expiry, cancellation window) read time from this
 * injected {@link Clock}, so tests can replace it and move time deterministically.
 */
@Configuration
public class ClockConfig {

    @Bean
    public Clock clock() {
        return Clock.systemUTC();
    }
}
