package com.clinic.queue.dtos;

import com.clinic.queue.enums.DoctorStatus;
import com.clinic.queue.enums.Speciality;

import java.time.LocalDate;
import java.util.List;

public record DoctorQueueResponse(
        Long doctorId,
        String doctorName,
        Speciality speciality,
        String roomNumber,
        DoctorStatus doctorStatus,
        LocalDate date,
        TokenQueueItem nowServing,
        TokenQueueItem nextUp,
        List<TokenQueueItem> waitingTokens,
        List<TokenQueueItem> unattendedTokens
) {
}
