package com.clinic.queue.controller;

import com.clinic.queue.dtos.AppointmentResponse;
import com.clinic.queue.dtos.BookAppointmentRequest;
import com.clinic.queue.dtos.DoctorAvailabilityResponse;
import com.clinic.queue.security.UserPrinciple;
import com.clinic.queue.service.AppointmentService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/appointments")
@RequiredArgsConstructor
public class AppointmentController {

    private final AppointmentService appointmentService;

    @GetMapping("/availability")
    public ResponseEntity<DoctorAvailabilityResponse> checkAvailability(
            @RequestParam Long doctorId,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date
    ) {
        return ResponseEntity.ok(appointmentService.checkDoctorAvailability(doctorId, date));
    }

    @PostMapping("/prebook")
    public ResponseEntity<AppointmentResponse> bookPreBook(
            @Valid @RequestBody BookAppointmentRequest request,
            @AuthenticationPrincipal UserPrinciple principal
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(appointmentService.bookPreBook(request, principal.getUser()));
    }

    @PostMapping("/onday")
    public ResponseEntity<AppointmentResponse> bookOnDay(
            @Valid @RequestBody BookAppointmentRequest request,
            @AuthenticationPrincipal UserPrinciple principal
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(appointmentService.bookOnDay(request, principal.getUser()));
    }

    @PostMapping("/offline")
    @PreAuthorize("hasAnyRole('RECEPTIONIST', 'ADMIN')")
    public ResponseEntity<AppointmentResponse> bookOffline(
            @Valid @RequestBody BookAppointmentRequest request,
            @AuthenticationPrincipal UserPrinciple principal
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(appointmentService.bookOffline(request, principal.getUser()));
    }

    @PostMapping("/emergency")
    @PreAuthorize("hasAnyRole('RECEPTIONIST', 'ADMIN')")
    public ResponseEntity<AppointmentResponse> bookEmergency(
            @Valid @RequestBody BookAppointmentRequest request,
            @AuthenticationPrincipal UserPrinciple principal
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(appointmentService.bookEmergency(request, principal.getUser()));
    }

    @GetMapping("/my")
    public ResponseEntity<List<AppointmentResponse>> getMyAppointments(
            @AuthenticationPrincipal UserPrinciple principal
    ) {
        return ResponseEntity.ok(appointmentService.getMyAppointments(principal.getUser()));
    }

    @PatchMapping("/{id}/cancel")
    public ResponseEntity<AppointmentResponse> cancelAppointment(
            @PathVariable Long id,
            @RequestParam(required = false) String reason,
            @AuthenticationPrincipal UserPrinciple principal
    ) {
        return ResponseEntity.ok(appointmentService.cancelAppointment(id, principal.getUser(), reason));
    }

    @PatchMapping("/{id}/switch-doctor")
    @PreAuthorize("hasRole('RECEPTIONIST')")
    public ResponseEntity<AppointmentResponse> switchDoctor(
            @PathVariable Long id,
            @RequestParam Long newDoctorId,
            @AuthenticationPrincipal UserPrinciple principal
    ) {
        return ResponseEntity.ok(appointmentService.switchDoctor(id, newDoctorId, principal.getUser()));
    }
}
