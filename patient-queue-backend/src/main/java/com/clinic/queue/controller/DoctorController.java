package com.clinic.queue.controller;

import com.clinic.queue.dtos.CreateDoctorRequest;
import com.clinic.queue.dtos.DoctorResponse;
import com.clinic.queue.dtos.DoctorSummary;
import com.clinic.queue.dtos.UpdateScheduleRequest;
import com.clinic.queue.enums.DoctorStatus;
import com.clinic.queue.enums.Speciality;
import com.clinic.queue.service.DoctorService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/doctors")
@RequiredArgsConstructor
public class DoctorController {

    private final DoctorService doctorService;

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<DoctorResponse> createDoctor(@Valid @RequestBody CreateDoctorRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(doctorService.createDoctor(request));
    }

    @GetMapping
    public ResponseEntity<List<DoctorSummary>> getAllDoctors(@RequestParam(required = false) Speciality speciality) {
        return ResponseEntity.ok(doctorService.getAllDoctors(speciality));
    }

    @GetMapping("/{id}")
    public ResponseEntity<DoctorResponse> getDoctorById(@PathVariable Long id) {
        return ResponseEntity.ok(doctorService.getDoctorById(id));
    }

    @PatchMapping("/{id}/schedule")
    @PreAuthorize("hasAnyRole('DOCTOR', 'ADMIN')")
    public ResponseEntity<DoctorResponse> updateSchedule(
            @PathVariable Long id,
            @Valid @RequestBody UpdateScheduleRequest request
    ) {
        return ResponseEntity.ok(doctorService.updateDoctorSchedule(id, request));
    }

    @PatchMapping("/{id}/status")
    @PreAuthorize("hasAnyRole('DOCTOR', 'RECEPTIONIST', 'ADMIN')")
    public ResponseEntity<DoctorSummary> updateStatus(
            @PathVariable Long id,
            @RequestParam DoctorStatus status
    ) {
        return ResponseEntity.ok(doctorService.updateDoctorStatus(id, status));
    }
}
