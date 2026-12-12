package com.eventbooking.repository;

import com.eventbooking.domain.Booking;
import com.eventbooking.domain.BookingStatus;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface BookingRepository extends JpaRepository<Booking, Long> {

    /** Fetches events in the same query so listing bookings does not trigger N+1 selects. */
    @Query("""
            select b from Booking b join fetch b.event
            where b.user.id = :userId
            order by b.bookedAt desc, b.id desc
            """)
    List<Booking> findAllByUserIdWithEvent(@Param("userId") Long userId);

    @Query("select b from Booking b join fetch b.event where b.id = :id")
    Optional<Booking> findByIdWithEvent(@Param("id") Long id);

    boolean existsByEventId(Long eventId);

    /** Compare-and-set: only a CONFIRMED booking can become CANCELLED, so a double cancel returns 0. */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("""
            update Booking b set b.status = :cancelled, b.cancelledAt = :now
            where b.id = :id and b.status = :confirmed
            """)
    int cancelIfConfirmed(
            @Param("id") Long id,
            @Param("now") Instant now,
            @Param("cancelled") BookingStatus cancelled,
            @Param("confirmed") BookingStatus confirmed);

    default int markCancelled(Long id, Instant now) {
        return cancelIfConfirmed(id, now, BookingStatus.CANCELLED, BookingStatus.CONFIRMED);
    }
}
