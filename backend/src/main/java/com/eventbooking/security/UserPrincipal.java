package com.eventbooking.security;

import com.eventbooking.domain.Role;

/** The authenticated caller, resolved from the database on every request. */
public record UserPrincipal(Long id, String email, Role role) {}
