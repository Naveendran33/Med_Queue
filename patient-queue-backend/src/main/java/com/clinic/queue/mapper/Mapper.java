package com.clinic.queue.mapper;

import com.clinic.queue.dtos.AppointmentResponse;
import com.clinic.queue.dtos.DoctorAvailabilityResponse;
import com.clinic.queue.dtos.DoctorQueueResponse;
import com.clinic.queue.dtos.DoctorResponse;
import com.clinic.queue.dtos.DoctorSummary;
import com.clinic.queue.dtos.LoginResponse;
import com.clinic.queue.dtos.NotificationResponse;
import com.clinic.queue.dtos.StatusAuditLogResponse;
import com.clinic.queue.dtos.TokenQueueItem;
import com.clinic.queue.dtos.UserResponse;
import com.clinic.queue.entity.Appointment;
import com.clinic.queue.entity.Doctor;
import com.clinic.queue.entity.DoctorSchedule;
import com.clinic.queue.entity.Notification;
import com.clinic.queue.entity.Patient;
import com.clinic.queue.entity.StatusAuditLog;
import com.clinic.queue.entity.User;

import java.time.LocalDate;
import java.util.List;

public class Mapper {
    private Mapper() {
        /* This utility class should not be instantiated */
    }



    public static DoctorResponse toCreatingDoctorResponse(Doctor doctor, DoctorSchedule schedule) {
        User user = doctor.getUser();
        return new DoctorResponse(
                doctor.getId(),
                user.getFullName(),
                user.getPhone(),
                doctor.getSpeciality(),
                doctor.getRoomNumber(),
                doctor.getQualification(),
                doctor.getExperienceYears(),
                doctor.getConsultantFee(),
                doctor.getStatus(),
                schedule.getStartTime(),
                schedule.getEndTime(),
                schedule.getBreakStart(),
                schedule.getBreakEnd(),
                schedule.getOnlinePreBookTokenPerDay(),
                schedule.getOnlineOnDayTokenPerDay(),
                schedule.getOfflineToken(),
                schedule.isBookingAvailable()
        );
    }

    public static DoctorSummary doctorToDoctorSummary(Doctor doctor){
        return new DoctorSummary(
                doctor.getId(),
                doctor.getUser().getFullName(),
                doctor.getSpeciality(),
                doctor.getRoomNumber(),
                doctor.getQualification(),
                doctor.getExperienceYears(),
                doctor.getConsultantFee(),
                doctor.getStatus()
        );
    }

    public static AppointmentResponse appointmentToResponse(Appointment appointment) {
        Doctor doctor = appointment.getDoctor();
        Patient patient = appointment.getPatient();
        return new AppointmentResponse(
                appointment.getId(),
                appointment.getTokenNumber(),
                appointment.getAppointmentDate(),
                doctor.getId(),
                doctor.getUser().getFullName(),
                doctor.getSpeciality(),
                doctor.getRoomNumber(),
                patient.getId(),
                patient.getFullName(),
                patient.getAge(),
                appointment.getSlotBucket(),
                appointment.getCriticalLevel(),
                appointment.getStatus(),
                appointment.getReason(),
                appointment.isMissedReentry(),
                appointment.getReassignedFromDoctorId(),
                appointment.getCreatedAt()
        );
    }

    public static NotificationResponse notificationToResponse(Notification notification) {
        return new NotificationResponse(
                notification.getId(),
                notification.getAppointmentId(),
                notification.getType(),
                notification.getMessage(),
                notification.isReadFlag(),
                notification.getCreatedAt()
        );
    }

    public static TokenQueueItem toQueueItem(Appointment appointment, boolean includePatientName) {
        return new TokenQueueItem(
                appointment.getId(),
                appointment.getTokenNumber(),
                includePatientName ? appointment.getPatient().getFullName() : null,
                appointment.getCriticalLevel(),
                appointment.getStatus(),
                appointment.isMissedReentry()
        );
    }

    public static DoctorQueueResponse toDoctorQueueResponse(
            Doctor doctor,
            LocalDate date,
            TokenQueueItem nowServing,
            TokenQueueItem nextUp,
            List<TokenQueueItem> waitingTokens,
            List<TokenQueueItem> unattendedTokens
    ) {
        return new DoctorQueueResponse(
                doctor.getId(),
                doctor.getUser().getFullName(),
                doctor.getSpeciality(),
                doctor.getRoomNumber(),
                doctor.getStatus(),
                date,
                nowServing,
                nextUp,
                waitingTokens,
                unattendedTokens
        );
    }

    public static LoginResponse toLoginResponse(User user, String token) {
        return new LoginResponse(
                token,
                user.getId(),
                user.getEmail(),
                user.getFullName(),
                user.getRole()
        );
    }

    public static DoctorAvailabilityResponse toDoctorAvailabilityResponse(
            Long doctorId,
            LocalDate date,
            DoctorSchedule schedule,
            int preBookRemaining,
            int onDayRemaining,
            boolean onDayUnlocked,
            int offlineRemaining
    ) {
        return new DoctorAvailabilityResponse(
                doctorId,
                date,
                schedule.isBookingAvailable(),
                schedule.getOnlinePreBookTokenPerDay(),
                preBookRemaining,
                schedule.getOnlineOnDayTokenPerDay(),
                onDayRemaining,
                onDayUnlocked,
                schedule.getOfflineToken(),
                offlineRemaining
        );
    }

    public static StatusAuditLogResponse statusAuditLogToResponse(StatusAuditLog log) {
        return new StatusAuditLogResponse(
                log.getId(),
                log.getAppointmentId(),
                log.getFromStatus(),
                log.getToStatus(),
                log.getChangedBy(),
                log.getReason(),
                log.getChangedAt()
        );
    }

    /** Maps a User entity to a safe response DTO excluding password hashes. */
    public static UserResponse toUserResponse(User user) {
        return new UserResponse(
                user.getId(),
                user.getEmail(),
                user.getFullName(),
                user.getPhone(),
                user.getRole()
        );
    }
}
