package com.eventbooking.dto;

import com.eventbooking.domain.Role;
import com.eventbooking.domain.User;
import java.time.Instant;

public record UserResponse(Long id, String email, String name, Role role, Instant createdAt) {

    public static UserResponse from(User user) {
        return new UserResponse(user.getId(), user.getEmail(), user.getName(), user.getRole(), user.getCreatedAt());
    }
}
