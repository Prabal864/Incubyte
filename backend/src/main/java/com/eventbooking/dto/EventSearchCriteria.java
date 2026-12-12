package com.eventbooking.dto;

import com.eventbooking.domain.EventCategory;
import java.math.BigDecimal;
import java.time.LocalDate;

/** All filters are optional and combined with AND. Dates are UTC calendar days, both inclusive. */
public record EventSearchCriteria(
        String name,
        String venue,
        EventCategory category,
        LocalDate dateFrom,
        LocalDate dateTo,
        BigDecimal minPrice,
        BigDecimal maxPrice) {}
