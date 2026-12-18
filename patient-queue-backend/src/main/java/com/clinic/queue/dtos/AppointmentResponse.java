package com.clinic.queue.dtos;

import com.clinic.queue.enums.AppointmentStatus;
import com.clinic.queue.enums.CriticalLevel;
import com.clinic.queue.enums.SlotBucket;
import com.clinic.queue.enums.Speciality;

import java.time.LocalDate;
import java.time.LocalDateTime;

public record AppointmentResponse(
        Long id,
        Integer tokenNumber,
        LocalDate appointmentDate,
        Long doctorId,
        String doctorName,
        Speciality speciality,
        String roomNumber,
        Long patientId,
        String patientName,
        Integer patientAge,
        SlotBucket slotBucket,
        CriticalLevel criticalLevel,
        AppointmentStatus status,
        String reason,
        boolean missedReentry,
        Long reassignedFromDoctorId,
        LocalDateTime createdAt
) {
}
