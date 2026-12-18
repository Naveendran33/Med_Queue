package com.clinic.queue.dtos;

import java.time.LocalDate;

public record DoctorAvailabilityResponse(
        Long doctorId,
        LocalDate date,
        boolean bookingAvailable,
        int preBookTotal,
        int preBookRemaining,
        int onDayTotal,
        int onDayRemaining,
        boolean onDayUnlocked,
        int offlineTotal,
        int offlineRemaining
) {
}
