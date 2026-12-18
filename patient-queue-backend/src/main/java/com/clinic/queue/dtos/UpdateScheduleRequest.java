package com.clinic.queue.dtos;

import jakarta.validation.constraints.Min;

import java.time.LocalTime;

public record UpdateScheduleRequest(
        LocalTime startTime,

        LocalTime endTime,

        LocalTime breakStart,

        LocalTime breakEnd,

        @Min(value = 0, message = "Pre-book token count cannot be negative")
        Integer onlinePreBookTokenPerDay,

        @Min(value = 0, message = "On-day token count cannot be negative")
        Integer onlineOnDayTokenPerDay,


        @Min(value = 0, message = "Offline token count cannot be negative")
        Integer offlineToken,

        Boolean bookingAvailable
) {
}
