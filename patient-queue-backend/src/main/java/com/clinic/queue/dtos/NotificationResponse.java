package com.clinic.queue.dtos;

import com.clinic.queue.enums.NotificationType;

import java.time.LocalDateTime;

public record NotificationResponse(
        Long id,
        Long appointmentId,
        NotificationType type,
        String message,
        boolean readFlag,
        LocalDateTime createdAt
) {
}
