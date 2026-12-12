package com.eventbooking.repository;

import com.eventbooking.domain.Event;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface EventRepository extends JpaRepository<Event, Long>, JpaSpecificationExecutor<Event> {

    boolean existsByCode(String code);

    boolean existsByCodeAndIdNot(String code, Long id);
}
