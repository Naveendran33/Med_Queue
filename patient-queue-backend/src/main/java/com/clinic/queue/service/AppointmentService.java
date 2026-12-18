package com.clinic.queue.service;

import com.clinic.queue.dtos.AppointmentResponse;
import com.clinic.queue.dtos.BookAppointmentRequest;
import com.clinic.queue.dtos.DoctorAvailabilityResponse;
import com.clinic.queue.entity.Appointment;
import com.clinic.queue.entity.Doctor;
import com.clinic.queue.entity.DoctorSchedule;
import com.clinic.queue.entity.Notification;
import com.clinic.queue.entity.Patient;
import com.clinic.queue.entity.StatusAuditLog;
import com.clinic.queue.entity.User;
import com.clinic.queue.enums.AppointmentStatus;
import com.clinic.queue.enums.CriticalLevel;
import com.clinic.queue.enums.NotificationType;
import com.clinic.queue.enums.Role;
import com.clinic.queue.enums.SlotBucket;
import com.clinic.queue.exception.custom.BookingNotAvailableException;
import com.clinic.queue.exception.custom.DoctorNotFound;
import com.clinic.queue.mapper.Mapper;
import com.clinic.queue.repository.AppointmentRepository;
import com.clinic.queue.repository.DoctorRepository;
import com.clinic.queue.repository.DoctorScheduleRepository;
import com.clinic.queue.repository.NotificationRepository;
import com.clinic.queue.repository.PatientRepository;
import com.clinic.queue.repository.StatusAuditLogRepository;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.NonNull;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;

@Service
@RequiredArgsConstructor
public class AppointmentService {

    private final AppointmentRepository appointmentRepository;
    private final DoctorRepository doctorRepository;
    private final DoctorScheduleRepository doctorScheduleRepository;
    private final PatientRepository patientRepository;
    private final StatusAuditLogRepository statusAuditLogRepository;
    private final NotificationRepository notificationRepository;

    @Transactional(readOnly = true)
    public DoctorAvailabilityResponse checkDoctorAvailability(Long doctorId, LocalDate date) {
        validateNotPast(date);

        Doctor doctor = getDoctor(doctorId);
        DoctorSchedule schedule = getDoctorSchedule(doctor);

        long preBookCount = countActiveTokens(doctorId, date, SlotBucket.PREBOOK);
        long onDayBookCount = countActiveTokens(doctorId, date, SlotBucket.ONDAY);
        long offlineBookCount = countActiveTokens(doctorId, date, SlotBucket.OFFLINE);

        int preBookTotal = schedule.getOnlinePreBookTokenPerDay();
        int onDayTotal = schedule.getOnlineOnDayTokenPerDay();
        int offlineTotal = schedule.getOfflineToken();

        boolean onDayUnlocked = date.equals(LocalDate.now());

        int preBookRemaining = Math.max(0, preBookTotal - (int) preBookCount);
        int onDayRemaining = onDayUnlocked ? Math.max(0, onDayTotal - (int) onDayBookCount) : 0;
        int offlineRemaining = Math.max(0, offlineTotal - (int) offlineBookCount);

        return Mapper.toDoctorAvailabilityResponse(
                doctorId,
                date,
                schedule,
                preBookRemaining,
                onDayRemaining,
                onDayUnlocked,
                offlineRemaining
        );
    }

    @Transactional
    public AppointmentResponse bookPreBook(BookAppointmentRequest request, User currentUser) {
        LocalDate date = request.appointmentDate();
        validateNotPast(date);

        Doctor doctor = getDoctor(request.doctorId());
        DoctorSchedule schedule = getDoctorSchedule(doctor);
        validateBookingOpen(schedule);

        long used = countActiveTokens(doctor.getId(), date, SlotBucket.PREBOOK);
        if (used >= schedule.getOnlinePreBookTokenPerDay()) {
            throw new BookingNotAvailableException("Pre-book tokens are full for this date");
        }

        return saveBooking(request, doctor, date, currentUser, SlotBucket.PREBOOK, CriticalLevel.NORMAL);
    }

    @Transactional
    public AppointmentResponse bookOnDay(BookAppointmentRequest request, User currentUser) {
        LocalDate date = request.appointmentDate();
        if (!date.equals(LocalDate.now())) {
            throw new BookingNotAvailableException("On-day tokens open only on the appointment date");
        }

        Doctor doctor = getDoctor(request.doctorId());
        DoctorSchedule schedule = getDoctorSchedule(doctor);
        validateBookingOpen(schedule);

        long used = countActiveTokens(doctor.getId(), date, SlotBucket.ONDAY);
        if (used >= schedule.getOnlineOnDayTokenPerDay()) {
            throw new BookingNotAvailableException("On-day tokens are full for today");
        }

        return saveBooking(request, doctor, date, currentUser, SlotBucket.ONDAY, CriticalLevel.NORMAL);
    }

    @Transactional
    public AppointmentResponse bookOffline(BookAppointmentRequest request, User currentUser) {
        LocalDate date = request.appointmentDate();
        validateNotPast(date);

        Doctor doctor = getDoctor(request.doctorId());
        DoctorSchedule schedule = getDoctorSchedule(doctor);
        validateBookingOpen(schedule);

        long used = countActiveTokens(doctor.getId(), date, SlotBucket.OFFLINE);
        if (used >= schedule.getOfflineToken()) {
            throw new BookingNotAvailableException("Offline tokens are full for this date");
        }

        return saveBooking(request, doctor, date, currentUser, SlotBucket.OFFLINE, CriticalLevel.NORMAL);
    }

    @Transactional
    public AppointmentResponse bookEmergency(BookAppointmentRequest request, User currentUser) {
        LocalDate today = LocalDate.now();
        Doctor doctor = getDoctor(request.doctorId());
        getDoctorSchedule(doctor);

        return saveBooking(request, doctor, today, currentUser, SlotBucket.OFFLINE, CriticalLevel.EMERGENCY);
    }

    @Transactional(readOnly = true)
    public List<AppointmentResponse> getMyAppointments(User currentUser) {
        return appointmentRepository
                .findByPatientUserIdOrderByAppointmentDateDescTokenNumberAsc(currentUser.getId())
                .stream()
                .map(Mapper::appointmentToResponse)
                .toList();
    }

    @Transactional
    public AppointmentResponse cancelAppointment(Long appointmentId, User currentUser, String reason) {
        Appointment appointment = getAppointment(appointmentId);
        verifyOwnerOrStaff(appointment, currentUser);

        AppointmentStatus currentStatus = appointment.getStatus();
        if (currentStatus != AppointmentStatus.BOOKED && currentStatus != AppointmentStatus.UN_ATTENDED) {
            throw new IllegalArgumentException("Only BOOKED or UN_ATTENDED appointments can be cancelled");
        }

        appointment.setStatus(AppointmentStatus.CANCELLED);
        appointment = appointmentRepository.save(appointment);

        saveAuditLog(appointment.getId(), currentStatus, AppointmentStatus.CANCELLED, currentUser.getEmail(),
                isBlank(reason) ? "Appointment cancelled" : reason);
        saveNotification(appointment.getPatient(), appointment.getId(), NotificationType.CANCELLED,
                "Token #" + appointment.getTokenNumber() + " with Dr. " + appointment.getDoctor().getUser().getFullName() + " was cancelled.");

        return Mapper.appointmentToResponse(appointment);
    }

    @Transactional
    public AppointmentResponse switchDoctor(Long appointmentId, Long newDoctorId, User currentUser) {
        if (currentUser.getRole() != Role.RECEPTIONIST) {
            throw new IllegalArgumentException("Only a receptionist can switch doctors for an appointment");
        }
        Appointment appointment = getAppointment(appointmentId);

        AppointmentStatus currentStatus = appointment.getStatus();
        if (currentStatus != AppointmentStatus.BOOKED && currentStatus != AppointmentStatus.UN_ATTENDED) {
            throw new IllegalArgumentException("Only BOOKED or UN_ATTENDED appointments can switch doctors");
        }

        Doctor oldDoctor = appointment.getDoctor();
        if (oldDoctor.getId().equals(newDoctorId)) {
            throw new IllegalArgumentException("Appointment is already assigned to this doctor");
        }

        Doctor newDoctor = getDoctor(newDoctorId);
        DoctorSchedule newSchedule = getDoctorSchedule(newDoctor);
        validateBookingOpen(newSchedule);

        int nextToken = nextTokenNumber(newDoctor.getId(), appointment.getAppointmentDate());

        appointment.setReassignedFromDoctorId(oldDoctor.getId());
        appointment.setDoctor(newDoctor);
        appointment.setTokenNumber(nextToken);
        appointment.setStatus(AppointmentStatus.BOOKED);
        appointment = appointmentRepository.save(appointment);

        saveAuditLog(appointment.getId(), currentStatus, AppointmentStatus.BOOKED, currentUser.getEmail(),
                "Switched doctor from ID " + oldDoctor.getId() + " to ID " + newDoctor.getId());
        saveNotification(appointment.getPatient(), appointment.getId(), NotificationType.DOCTOR_SWITCHED,
                "Your appointment moved to Dr. " + newDoctor.getUser().getFullName()
                        + " (Room " + newDoctor.getRoomNumber() + "). New Token #" + nextToken + ".");

        return Mapper.appointmentToResponse(appointment);
    }

    private AppointmentResponse saveBooking(
            BookAppointmentRequest request,
            Doctor doctor,
            LocalDate date,
            User currentUser,
            SlotBucket bucket,
            CriticalLevel criticalLevel
    ) {
        Patient patient = resolvePatient(request, currentUser, bucket == SlotBucket.OFFLINE);
        int nextToken = nextTokenNumber(doctor.getId(), date);

        Appointment appointment = new Appointment();
        appointment.setPatient(patient);
        appointment.setDoctor(doctor);
        appointment.setAppointmentDate(date);
        appointment.setTokenNumber(nextToken);
        appointment.setSlotBucket(bucket);
        appointment.setCriticalLevel(criticalLevel);
        appointment.setStatus(AppointmentStatus.BOOKED);
        appointment.setReason(request.reason());

        appointment = appointmentRepository.save(appointment);

        saveAuditLog(appointment.getId(), null, AppointmentStatus.BOOKED, currentUser.getEmail(),
                criticalLevel == CriticalLevel.EMERGENCY ? "Emergency appointment booked" : "Appointment booked");
        saveNotification(patient, appointment.getId(), NotificationType.BOOKED,
                "Booked Token #" + nextToken + " with Dr. " + doctor.getUser().getFullName() + " on " + date + ".");

        return Mapper.appointmentToResponse(appointment);
    }

    private Patient resolvePatient(BookAppointmentRequest request, User currentUser, boolean isWalkIn) {
        if (request.patientId() != null) {
            Patient existing = patientRepository.findById(request.patientId())
                    .orElseThrow(() -> new IllegalArgumentException("Patient not found"));
            if (!isWalkIn && (existing.getUser() == null || !existing.getUser().getId().equals(currentUser.getId()))) {
                throw new IllegalArgumentException("You are not authorized to book for this patient profile");
            }
            return existing;
        }

        Patient patient = getPatient(request, currentUser, isWalkIn);
        return patientRepository.save(patient);
    }

    private @NonNull Patient getPatient(BookAppointmentRequest request, User currentUser, boolean isWalkIn) {
        if (isBlank(request.patientName()) || isBlank(request.phone()) || request.age() == null || isBlank(request.gender())) {
            throw new IllegalArgumentException("Patient name, phone, age, and gender are required when patientId is not provided");
        }

        String gender = request.gender().trim();
        boolean isPregnant = !gender.equalsIgnoreCase("male") && Boolean.TRUE.equals(request.pregnant());

        Patient patient = new Patient();
        patient.setUser(isWalkIn ? null : currentUser);
        patient.setFullName(request.patientName().trim());
        patient.setPhone(request.phone().trim());
        patient.setAge(request.age());
        patient.setGender(gender);
        patient.setPregnant(isPregnant);
        return patient;
    }

    private int nextTokenNumber(Long doctorId, LocalDate date) {
        return appointmentRepository
                .findTopByDoctorIdAndAppointmentDateOrderByTokenNumberDesc(doctorId, date)
                .map(a -> a.getTokenNumber() + 1)
                .orElse(1);
    }

    private void verifyOwnerOrStaff(Appointment appointment, User currentUser) {
        boolean isStaff = currentUser.getRole() == Role.RECEPTIONIST || currentUser.getRole() == Role.ADMIN;
        if (isStaff) {
            return;
        }
        User owner = appointment.getPatient().getUser();
        if (owner == null || !owner.getId().equals(currentUser.getId())) {
            throw new IllegalArgumentException("You are not authorized to modify this appointment");
        }
    }

    private void saveAuditLog(Long appointmentId, AppointmentStatus from, AppointmentStatus to, String changedBy, String reason) {
        StatusAuditLog log = new StatusAuditLog();
        log.setAppointmentId(appointmentId);
        log.setFromStatus(from);
        log.setToStatus(to);
        log.setChangedBy(changedBy);
        log.setReason(reason);
        statusAuditLogRepository.save(log);
    }

    private void saveNotification(Patient patient, Long appointmentId, NotificationType type, String message) {
        Notification notification = new Notification();
        notification.setPatient(patient);
        notification.setAppointmentId(appointmentId);
        notification.setType(type);
        notification.setMessage(message);
        notificationRepository.save(notification);
    }

    private long countActiveTokens(Long doctorId, LocalDate date, SlotBucket bucket) {
        return appointmentRepository.countByDoctorIdAndAppointmentDateAndSlotBucketAndStatusNot(
                doctorId, date, bucket, AppointmentStatus.CANCELLED
        );
    }

    private void validateNotPast(LocalDate date) {
        if (date.isBefore(LocalDate.now())) {
            throw new IllegalArgumentException("Date cannot be in the past");
        }
    }

    private void validateBookingOpen(DoctorSchedule schedule) {
        if (!schedule.isBookingAvailable()) {
            throw new BookingNotAvailableException("Doctor is not accepting bookings right now");
        }
    }

    private boolean isBlank(String value) {
        return value == null || value.isBlank();
    }

    private @NonNull Appointment getAppointment(Long appointmentId) {
        return appointmentRepository.findById(appointmentId)
                .orElseThrow(() -> new IllegalArgumentException("Appointment not found"));
    }

    private @NonNull DoctorSchedule getDoctorSchedule(Doctor doctor) {
        return doctorScheduleRepository.findByDoctor(doctor).orElseThrow(() -> new DoctorNotFound("Doctor Not Found"));
    }

    private @NonNull Doctor getDoctor(Long doctorId) {
        return doctorRepository.findById(doctorId).orElseThrow(() -> new DoctorNotFound("Doctor Not Found"));
    }
}
