package com.clinic.queue.controller;

import com.clinic.queue.dtos.AppointmentResponse;
import com.clinic.queue.dtos.DoctorQueueResponse;
import com.clinic.queue.enums.Role;
import com.clinic.queue.security.UserPrinciple;
import com.clinic.queue.service.QueueService;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;

@RestController
@RequestMapping("/api/queue")
@RequiredArgsConstructor
public class QueueController {

    private final QueueService queueService;

    @GetMapping("/doctors/{doctorId}")
    public ResponseEntity<DoctorQueueResponse> getDoctorQueue(
            @PathVariable Long doctorId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @AuthenticationPrincipal UserPrinciple principal
    ) {
        LocalDate targetDate = date != null ? date : LocalDate.now();
        Role role = principal.getUser().getRole();
        boolean includeNames = role != Role.PATIENT;
        return ResponseEntity.ok(queueService.getDoctorQueue(doctorId, targetDate, includeNames));
    }

    @PostMapping("/doctors/{doctorId}/call-next")
    @PreAuthorize("hasAnyRole('DOCTOR', 'ADMIN')")
    public ResponseEntity<DoctorQueueResponse> callNext(
            @PathVariable Long doctorId,
            @AuthenticationPrincipal UserPrinciple principal
    ) {
        return ResponseEntity.ok(queueService.callNext(doctorId, principal.getUser()));
    }

    @PatchMapping("/appointments/{appointmentId}/complete")
    @PreAuthorize("hasAnyRole('DOCTOR', 'ADMIN')")
    public ResponseEntity<AppointmentResponse> completeAppointment(
            @PathVariable Long appointmentId,
            @AuthenticationPrincipal UserPrinciple principal
    ) {
        return ResponseEntity.ok(queueService.completeAppointment(appointmentId, principal.getUser()));
    }

    @PatchMapping("/appointments/{appointmentId}/unattended")
    @PreAuthorize("hasAnyRole('DOCTOR', 'RECEPTIONIST', 'ADMIN')")
    public ResponseEntity<AppointmentResponse> markUnattended(
            @PathVariable Long appointmentId,
            @AuthenticationPrincipal UserPrinciple principal
    ) {
        return ResponseEntity.ok(queueService.markUnattended(appointmentId, principal.getUser()));
    }

    @PostMapping("/appointments/{appointmentId}/requeue-last")
    public ResponseEntity<AppointmentResponse> requeueAtEnd(
            @PathVariable Long appointmentId,
            @AuthenticationPrincipal UserPrinciple principal
    ) {
        return ResponseEntity.ok(queueService.requeueAtEnd(appointmentId, principal.getUser()));
    }
}
