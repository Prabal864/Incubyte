package com.eventbooking.controller;

import com.eventbooking.domain.EventCategory;
import org.springframework.core.convert.converter.Converter;
import org.springframework.stereotype.Component;

/** Lets query parameters such as {@code ?category=concert} bind to {@link EventCategory}. */
@Component
public class StringToEventCategoryConverter implements Converter<String, EventCategory> {

    @Override
    public EventCategory convert(String source) {
        return EventCategory.fromValue(source);
    }
}
