package com.clinic.queue.service;

import com.clinic.queue.dtos.CreateDoctorRequest;
import com.clinic.queue.dtos.DoctorResponse;
import com.clinic.queue.dtos.DoctorSummary;
import com.clinic.queue.dtos.UpdateScheduleRequest;
import com.clinic.queue.entity.Doctor;
import com.clinic.queue.entity.DoctorSchedule;
import com.clinic.queue.entity.User;
import com.clinic.queue.enums.DoctorStatus;
import com.clinic.queue.enums.Role;
import com.clinic.queue.enums.Speciality;
import com.clinic.queue.exception.custom.AlreadyADoctorException;
import com.clinic.queue.exception.custom.DoctorNotFound;
import com.clinic.queue.exception.custom.UserNotFoundException;
import com.clinic.queue.mapper.Mapper;
import com.clinic.queue.repository.DoctorRepository;
import com.clinic.queue.repository.DoctorScheduleRepository;
import com.clinic.queue.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

@Service
@RequiredArgsConstructor
public class DoctorService {
    private final DoctorRepository doctorRepository;
    private final DoctorScheduleRepository doctorScheduleRepository;
    private final UserRepository userRepository;

    @Transactional
    public DoctorResponse createDoctor(CreateDoctorRequest request){
        Optional<User> user = userRepository.findById(request.userId());
        if(user.isPresent()){
            if(user.get().getRole().equals(Role.DOCTOR)){
                throw new AlreadyADoctorException("Already a Doctor");
            }

            if(doctorRepository.existsByRoomNumber(request.roomNumber())){
                throw new IllegalArgumentException("Room Already Booked");
            }

            user.get().setRole(Role.DOCTOR);
            userRepository.save(user.get());

            Doctor doctor = new Doctor();
            doctor.setUser(user.get());
            doctor.setConsultantFee(request.consultantFee());
            doctor.setExperienceYears(request.experienceYears());
            doctor.setQualification(request.qualification());
            doctor.setRoomNumber(request.roomNumber());
            doctor.setSpeciality(request.speciality());

            doctor = doctorRepository.save(doctor);

            DoctorSchedule schedule = new DoctorSchedule();

            schedule.setDoctor(doctor);
            schedule.setBreakStart(request.breakStart());
            schedule.setBreakEnd(request.breakEnd());
            schedule.setStartTime(request.startTime());
            schedule.setEndTime(request.endTime());

            if(schedule.getEndTime().isBefore(schedule.getStartTime())){
                throw new IllegalArgumentException("End Time Must be After Start Time");
            }


            schedule = doctorScheduleRepository.save(schedule);

            return Mapper.toCreatingDoctorResponse(doctor,schedule);
        }else{
            throw new UserNotFoundException("User Not Exits Try to Create User");
        }
    }

    @Transactional(readOnly = true)
    public List<DoctorSummary> getAllDoctors(Speciality speciality){

        if(speciality == null){
         return doctorRepository.findAll().stream().map(Mapper::doctorToDoctorSummary).toList();
        }else{
            return doctorRepository.findAllBySpeciality(speciality).stream().map(Mapper::doctorToDoctorSummary).toList();
        }
    }

    @Transactional(readOnly = true)
    public DoctorResponse getDoctorById(Long doctorId){
        Doctor doctor = getDoctorHelper(doctorId);

        DoctorSchedule schedule = doctorScheduleRepository.findByDoctor(doctor).orElseThrow(() -> new DoctorNotFound("Doctor Not Found"));

        return Mapper.toCreatingDoctorResponse(doctor,schedule);
    }

    @Transactional
    public DoctorResponse updateDoctorSchedule(Long doctorId, UpdateScheduleRequest request){
        Doctor doctor = getDoctorHelper(doctorId);

        DoctorSchedule schedule = doctorScheduleRepository.findByDoctor(doctor).orElseThrow(()-> new DoctorNotFound("Doctor Not Found"));

        if(request.bookingAvailable() != null){
            schedule.setBookingAvailable(request.bookingAvailable());
        }
        if (request.startTime() != null) {
            schedule.setStartTime(request.startTime());
        }
        if (request.endTime() != null) {
            schedule.setEndTime(request.endTime());
        }
        if (request.breakStart() != null) {
            schedule.setBreakStart(request.breakStart());
        }
        if (request.breakEnd() != null) {
            schedule.setBreakEnd(request.breakEnd());
        }

        if (!schedule.getEndTime().isAfter(schedule.getStartTime())) {
            throw new IllegalArgumentException("End time must be after start time");
        }
        if (schedule.getBreakStart() != null && schedule.getBreakEnd() != null
                && !schedule.getBreakEnd().isAfter(schedule.getBreakStart())) {
            throw new IllegalArgumentException("Break end must be after break start");
        }
        if(request.offlineToken() != null){
            schedule.setOfflineToken(request.offlineToken());
        }
        if(request.onlineOnDayTokenPerDay() != null){
            schedule.setOnlineOnDayTokenPerDay(request.onlineOnDayTokenPerDay());
        }
        if(request.onlinePreBookTokenPerDay() != null){
            schedule.setOnlinePreBookTokenPerDay(request.onlinePreBookTokenPerDay());
        }

        doctorScheduleRepository.save(schedule);

        return Mapper.toCreatingDoctorResponse(doctor,schedule);
    }

    @Transactional
    public DoctorSummary updateDoctorStatus(Long doctorId, DoctorStatus status){
        Doctor doctor = getDoctorHelper(doctorId);

        doctor.setStatus(status);

        doctor = doctorRepository.save(doctor);

        return Mapper.doctorToDoctorSummary(doctor);
    }


    private Doctor getDoctorHelper(Long doctorId){
        return doctorRepository.findById(doctorId).orElseThrow(()-> new DoctorNotFound("Doctor Not Found"));
    }



}
