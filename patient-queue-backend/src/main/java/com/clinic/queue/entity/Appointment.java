package com.clinic.queue.entity;

import com.clinic.queue.enums.AppointmentStatus;
import com.clinic.queue.enums.CriticalLevel;
import com.clinic.queue.enums.SlotBucket;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "appointments",uniqueConstraints = @UniqueConstraint(columnNames = {"doctor_id", "appointment_date", "token_number"}))
@NoArgsConstructor
@AllArgsConstructor
@Getter
@Setter
public class Appointment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "patient_id",nullable = false)
    private Patient patient;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "doctor_id",nullable = false)
    private Doctor doctor;

    @Column(name = "appointment_date",nullable = false)
    private LocalDate appointmentDate;

    @Column(name = "token_number",nullable = false)
    private Integer tokenNumber;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private SlotBucket slotBucket;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private AppointmentStatus status = AppointmentStatus.BOOKED;

    @Column(length = 500)
    private String reason;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private CriticalLevel criticalLevel = CriticalLevel.NORMAL;

    @Column(nullable = false)
    private boolean missedReentry = false;

    @Column(name = "reassigned_from_doctor_id")
    private Long reassignedFromDoctorId;

    @CreationTimestamp
    @Column(name = "created_at")
    private LocalDateTime createdAt;

    @Column(name = "called_at")
    private LocalDateTime calledAt;

    @Column(name = "completed_at")
    private LocalDateTime completedAt;

    @Version
    private Long version;
}
