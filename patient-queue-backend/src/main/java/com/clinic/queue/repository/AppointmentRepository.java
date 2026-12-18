package com.clinic.queue.repository;

import com.clinic.queue.entity.Appointment;
import com.clinic.queue.enums.AppointmentStatus;
import com.clinic.queue.enums.SlotBucket;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface AppointmentRepository extends JpaRepository<Appointment,Long> {
    long countByDoctorIdAndAppointmentDateAndSlotBucketAndStatusNot(Long doctorId, LocalDate appointmentDate, SlotBucket slotBucket, AppointmentStatus status);
    Optional<Appointment> findTopByDoctorIdAndAppointmentDateOrderByTokenNumberDesc(Long doctorId, LocalDate appointmentDate);
    List<Appointment> findByPatientUserIdOrderByAppointmentDateDescTokenNumberAsc(Long userId);
    List<Appointment> findByDoctorIdAndAppointmentDate(Long doctorId,LocalDate appointmentDate);
}
