package com.eventbooking.controller;

import com.eventbooking.domain.Booking;
import com.eventbooking.dto.BookTicketsRequest;
import com.eventbooking.dto.BookingResponse;
import com.eventbooking.security.UserPrincipal;
import com.eventbooking.service.BookingService;
import jakarta.validation.Valid;
import java.time.Clock;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
public class BookingController {

    private final BookingService bookingService;
    private final Clock clock;

    public BookingController(BookingService bookingService, Clock clock) {
        this.bookingService = bookingService;
        this.clock = clock;
    }

    @PostMapping("/events/{eventId}/book")
    @ResponseStatus(HttpStatus.CREATED)
    public BookingResponse book(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable long eventId,
            @Valid @RequestBody BookTicketsRequest request) {
        return toResponse(bookingService.book(principal.id(), eventId, request.tickets()));
    }

    @GetMapping("/bookings/me")
    public List<BookingResponse> myBookings(@AuthenticationPrincipal UserPrincipal principal) {
        return bookingService.listForUser(principal.id()).stream().map(this::toResponse).toList();
    }

    @PostMapping("/bookings/{bookingId}/cancel")
    public BookingResponse cancel(@AuthenticationPrincipal UserPrincipal principal, @PathVariable long bookingId) {
        return toResponse(bookingService.cancel(principal.id(), bookingId));
    }

    private BookingResponse toResponse(Booking booking) {
        return BookingResponse.from(booking, clock.instant());
    }
}
