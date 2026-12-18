package com.clinic.queue.dtos;

import com.clinic.queue.enums.Role;

public record LoginResponse(
        String token,
        Long userId,
        String email,
        String fullName,
        Role role
) {
}
