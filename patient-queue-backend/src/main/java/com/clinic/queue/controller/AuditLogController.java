package com.clinic.queue.controller;

import com.clinic.queue.dtos.StatusAuditLogResponse;
import com.clinic.queue.service.AuditLogService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/audit-logs")
@RequiredArgsConstructor
public class AuditLogController {

    private final AuditLogService auditLogService;

    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<List<StatusAuditLogResponse>> getAuditLogs(
            @RequestParam(required = false) Long appointmentId
    ) {
        return ResponseEntity.ok(auditLogService.getAuditLogs(appointmentId));
    }
}
