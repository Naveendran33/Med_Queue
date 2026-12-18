package com.clinic.queue.dtos;

import com.clinic.queue.enums.Speciality;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;
import java.time.LocalTime;

public record CreateDoctorRequest(

        @NotNull(message = "User ID is required")
        Long userId,

        @NotNull(message = "Speciality is required")
        Speciality speciality,

        @NotBlank(message = "Room number is required")
        String roomNumber,

        @NotBlank(message = "Qualification is required")
        String qualification,

        @NotNull(message = "Experience years is required")
        @Min(value = 0, message = "Experience years cannot be negative")
        Integer experienceYears,

        @NotNull(message = "Consultant fee is required")
        @DecimalMin(value = "0.0", message = "Consultant fee cannot be negative")
        BigDecimal consultantFee,

        @NotNull(message = "Start time is required")
        LocalTime startTime,

        @NotNull(message = "End time is required")
        LocalTime endTime,

        LocalTime breakStart,

        LocalTime breakEnd
) {
}
