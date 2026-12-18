package com.clinic.queue.repository;

import com.clinic.queue.entity.StatusAuditLog;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface StatusAuditLogRepository extends JpaRepository<StatusAuditLog, Long> {
    List<StatusAuditLog> findAllByOrderByChangedAtDesc();
    List<StatusAuditLog> findByAppointmentIdOrderByChangedAtAsc(Long appointmentId);
}
