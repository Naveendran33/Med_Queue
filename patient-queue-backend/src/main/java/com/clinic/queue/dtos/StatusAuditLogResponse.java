package com.clinic.queue.dtos;

import com.clinic.queue.enums.AppointmentStatus;

import java.time.LocalDateTime;

public record StatusAuditLogResponse(
        Long id,
        Long appointmentId,
        AppointmentStatus fromStatus,
        AppointmentStatus toStatus,
        String changedBy,
        String reason,
        LocalDateTime changedAt
) {
}
