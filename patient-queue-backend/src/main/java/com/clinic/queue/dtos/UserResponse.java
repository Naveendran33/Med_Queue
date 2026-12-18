package com.clinic.queue.dtos;

import com.clinic.queue.enums.Role;

public record UserResponse(
        Long id,
        String email,
        String fullName,
        String phone,
        Role role
) {
}
