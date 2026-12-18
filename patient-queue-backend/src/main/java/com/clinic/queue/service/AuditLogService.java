package com.clinic.queue.service;

import com.clinic.queue.dtos.StatusAuditLogResponse;
import com.clinic.queue.entity.StatusAuditLog;
import com.clinic.queue.mapper.Mapper;
import com.clinic.queue.repository.StatusAuditLogRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class AuditLogService {

    private final StatusAuditLogRepository statusAuditLogRepository;

    @Transactional(readOnly = true)
    public List<StatusAuditLogResponse> getAuditLogs(Long appointmentId) {
        List<StatusAuditLog> logs = appointmentId != null
                ? statusAuditLogRepository.findByAppointmentIdOrderByChangedAtAsc(appointmentId)
                : statusAuditLogRepository.findAllByOrderByChangedAtDesc();

        return logs.stream()
                .map(Mapper::statusAuditLogToResponse)
                .toList();
    }
}
