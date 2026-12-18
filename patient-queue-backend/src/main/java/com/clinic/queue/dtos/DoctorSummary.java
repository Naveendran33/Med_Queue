package com.clinic.queue.dtos;

import com.clinic.queue.enums.DoctorStatus;
import com.clinic.queue.enums.Speciality;

import java.math.BigDecimal;

public record DoctorSummary(
        Long id,
        String fullName,
        Speciality speciality,
        String roomNumber,
        String qualification,
        Integer experienceYears,
        BigDecimal consultantFee,
        DoctorStatus status
) {

}
