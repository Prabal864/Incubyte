package com.eventbooking.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import org.hibernate.annotations.DynamicUpdate;

/**
 * A bookable event.
 *
 * <p>{@code seatsAvailable} has no setter on purpose: it is only changed through the atomic
 * UPDATE statements in {@code EventRepository}. {@link DynamicUpdate} makes Hibernate write only the
 * columns that actually changed, so an admin editing the event's name can never overwrite a seat
 * count that a concurrent booking just reduced.
 */
@Entity
@Table(name = "events", indexes = @Index(name = "idx_events_starts_at", columnList = "starts_at"))
@DynamicUpdate
public class Event {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 32)
    private String code;

    @Column(nullable = false, length = 200)
    private String name;

    @Column(nullable = false, length = 200)
    private String venue;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private EventCategory category;

    @Column(name = "starts_at", nullable = false)
    private Instant startsAt;

    @Column(name = "ticket_price", nullable = false, precision = 12, scale = 2)
    private BigDecimal ticketPrice;

    @Column(name = "seats_available", nullable = false)
    private int seatsAvailable;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected Event() {
        // required by JPA
    }

    public Event(
            String code,
            String name,
            String venue,
            EventCategory category,
            Instant startsAt,
            BigDecimal ticketPrice,
            int seatsAvailable,
            Instant createdAt) {
        this.code = code;
        this.name = name;
        this.venue = venue;
        this.category = category;
        this.startsAt = startsAt;
        this.ticketPrice = ticketPrice;
        this.seatsAvailable = seatsAvailable;
        this.createdAt = createdAt;
    }

    public Long getId() {
        return id;
    }

    public String getCode() {
        return code;
    }

    public void setCode(String code) {
        this.code = code;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getVenue() {
        return venue;
    }

    public void setVenue(String venue) {
        this.venue = venue;
    }

    public EventCategory getCategory() {
        return category;
    }

    public void setCategory(EventCategory category) {
        this.category = category;
    }

    public Instant getStartsAt() {
        return startsAt;
    }

    public void setStartsAt(Instant startsAt) {
        this.startsAt = startsAt;
    }

    public BigDecimal getTicketPrice() {
        return ticketPrice;
    }

    public void setTicketPrice(BigDecimal ticketPrice) {
        this.ticketPrice = ticketPrice;
    }

    public int getSeatsAvailable() {
        return seatsAvailable;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
