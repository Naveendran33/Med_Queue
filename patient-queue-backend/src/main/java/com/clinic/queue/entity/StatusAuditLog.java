package com.clinic.queue.entity;


import com.clinic.queue.enums.AppointmentStatus;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;

@Entity
@Table(name = "status_audit_logs")
@NoArgsConstructor
@AllArgsConstructor
@Getter
@Setter
public class StatusAuditLog {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "appointment_id",nullable = false)
    private Long appointmentId;

    @Enumerated(EnumType.STRING)
    @Column(name = "from_status")
    private AppointmentStatus fromStatus;

    @Enumerated(EnumType.STRING)
    @Column(name = "to_status",nullable = false)
    private AppointmentStatus toStatus;

    @Column(name = "changed_by",nullable = false)
    private String changedBy;

    @Column(length = 500)
    private String reason;

    @CreationTimestamp
    @Column(nullable = false,updatable = false,name = "changed_at")
    private LocalDateTime changedAt;


}
