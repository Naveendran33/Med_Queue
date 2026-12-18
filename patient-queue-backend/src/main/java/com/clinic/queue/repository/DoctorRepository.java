package com.clinic.queue.repository;

import com.clinic.queue.entity.Doctor;
import com.clinic.queue.enums.Speciality;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface DoctorRepository extends JpaRepository<Doctor,Long> {
    List<Doctor> findAllBySpeciality(Speciality speciality);
    boolean existsByRoomNumber(String roomNumber);
}
