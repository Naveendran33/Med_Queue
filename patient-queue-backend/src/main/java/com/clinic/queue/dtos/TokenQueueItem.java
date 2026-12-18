package com.clinic.queue.dtos;

import com.clinic.queue.enums.AppointmentStatus;
import com.clinic.queue.enums.CriticalLevel;

public record TokenQueueItem(
        Long appointmentId,
        Integer tokenNumber,
        String patientName,
        CriticalLevel criticalLevel,
        AppointmentStatus status,
        boolean missedReentry
) {
}
