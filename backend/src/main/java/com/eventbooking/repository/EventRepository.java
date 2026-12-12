package com.eventbooking.repository;

import com.eventbooking.domain.Event;
import java.time.Instant;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface EventRepository extends JpaRepository<Event, Long>, JpaSpecificationExecutor<Event> {

    boolean existsByCode(String code);

    boolean existsByCodeAndIdNot(String code, Long id);

    /**
     * Atomically takes {@code tickets} seats if, and only if, the event has not started and enough
     * seats remain. Checking and decrementing in one statement means concurrent bookings can never
     * oversell, with no read-then-write race.
     *
     * @return 1 if the seats were reserved, 0 if the guard failed
     */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("""
            update Event e set e.seatsAvailable = e.seatsAvailable - :tickets
            where e.id = :id and e.seatsAvailable >= :tickets and e.startsAt > :now
            """)
    int reserveSeats(@Param("id") Long id, @Param("tickets") int tickets, @Param("now") Instant now);

    /** Atomically adds seats (admin top-up, or tickets returned by a cancellation). */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("update Event e set e.seatsAvailable = e.seatsAvailable + :seats where e.id = :id")
    int incrementSeats(@Param("id") Long id, @Param("seats") int seats);
}
