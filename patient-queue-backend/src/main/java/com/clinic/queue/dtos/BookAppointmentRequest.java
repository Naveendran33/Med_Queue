package com.clinic.queue.dtos;

import jakarta.validation.constraints.FutureOrPresent;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

public record BookAppointmentRequest(
        @NotNull(message = "Doctor ID is required")
        Long doctorId,

        @NotNull(message = "Appointment date is required")
        @FutureOrPresent(message = "Appointment date cannot be in the past")
        LocalDate appointmentDate,

        Long patientId,

        String patientName,

        @Size(max = 20, message = "Phone number must be at most 20 characters")
        String phone,

        @Min(value = 0, message = "Age cannot be negative")
        @Max(value = 130, message = "Please enter a valid age")
        Integer age,

        String gender,

        Boolean pregnant,

        @Size(max = 500, message = "Reason must be at most 500 characters")
        String reason
) {
}
