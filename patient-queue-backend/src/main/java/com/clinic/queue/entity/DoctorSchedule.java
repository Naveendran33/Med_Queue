package com.clinic.queue.entity;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalTime;

@Entity
@Table(name = "doctor_schedules")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class DoctorSchedule {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "doctor_id",nullable = false,unique = true)
    private Doctor doctor;

    @Column(nullable = false)
    private LocalTime startTime;

    @Column(nullable = false)
    private LocalTime endTime;

    private LocalTime breakStart;

    private LocalTime breakEnd;

    @Column(nullable = false)
    private Integer onlinePreBookTokenPerDay = 20;

    @Column(nullable = false)
    private Integer onlineOnDayTokenPerDay = 5;

    @Column(nullable = false)
    private Integer offlineToken = 5;

    @Column(nullable = false)
    private boolean bookingAvailable = true;
}
