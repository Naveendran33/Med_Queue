package com.clinic.queue.dtos;

import com.clinic.queue.enums.DoctorStatus;
import com.clinic.queue.enums.Speciality;

import java.math.BigDecimal;
import java.time.LocalTime;

public record DoctorResponse(
        Long id,
        String fullName,
        String phone,
        Speciality speciality,
        String roomNumber,
        String qualification,
        Integer experienceYears,
        BigDecimal consultantFee,
        DoctorStatus status,
        LocalTime startTime,
        LocalTime endTime,
        LocalTime breakStart,
        LocalTime breakEnd,
        Integer onlinePreBookTokenPerDay,
        Integer onlineOnDayTokenPerDay,
        Integer offlineToken,
        boolean bookingAvailable
) {
}
