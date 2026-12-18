package com.clinic.queue.repository;

import com.clinic.queue.entity.Doctor;
import com.clinic.queue.entity.DoctorSchedule;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface DoctorScheduleRepository extends JpaRepository<DoctorSchedule,Long> {
    Optional<DoctorSchedule> findByDoctor(Doctor doctor);
}
