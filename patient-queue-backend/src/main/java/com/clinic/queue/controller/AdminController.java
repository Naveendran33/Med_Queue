package com.clinic.queue.controller;

import com.clinic.queue.dtos.RegisterRequest;
import com.clinic.queue.dtos.UserResponse;
import com.clinic.queue.service.AuthService;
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
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/** Admin-only endpoints for staff account management. */
@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
public class AdminController {

    private final AuthService authService;

    /** Lists all active RECEPTIONIST accounts. */
    @GetMapping("/receptionists")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<List<UserResponse>> getReceptionists() {
        return ResponseEntity.ok(authService.getReceptionists());
    }

    /** Creates a new RECEPTIONIST account directly. */
    @PostMapping("/receptionists")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<UserResponse> createReceptionist(@Valid @RequestBody RegisterRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(authService.createReceptionist(request));
    }

    /** Promotes an existing PATIENT user to RECEPTIONIST by userId. */
    @PatchMapping("/users/{userId}/receptionist")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<UserResponse> promoteToReceptionist(@PathVariable Long userId) {
        return ResponseEntity.ok(authService.promoteToReceptionist(userId));
    }
}
