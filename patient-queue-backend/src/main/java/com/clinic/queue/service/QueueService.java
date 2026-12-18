package com.clinic.queue.service;

import com.clinic.queue.dtos.AppointmentResponse;
import com.clinic.queue.dtos.DoctorQueueResponse;
import com.clinic.queue.dtos.TokenQueueItem;
import com.clinic.queue.entity.Appointment;
import com.clinic.queue.entity.Doctor;
import com.clinic.queue.entity.Notification;
import com.clinic.queue.entity.Patient;
import com.clinic.queue.entity.StatusAuditLog;
import com.clinic.queue.entity.User;
import com.clinic.queue.enums.AppointmentStatus;
import com.clinic.queue.enums.CriticalLevel;
import com.clinic.queue.enums.NotificationType;
import com.clinic.queue.enums.Role;
import com.clinic.queue.exception.custom.DoctorNotFound;
import com.clinic.queue.mapper.Mapper;
import com.clinic.queue.repository.AppointmentRepository;
import com.clinic.queue.repository.DoctorRepository;
import com.clinic.queue.repository.NotificationRepository;
import com.clinic.queue.repository.StatusAuditLogRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.List;

@Service
@RequiredArgsConstructor
public class QueueService {

    private static final Comparator<Appointment> QUEUE_ORDER = Comparator
            .comparing((Appointment a) -> a.getCriticalLevel() == CriticalLevel.EMERGENCY ? 0 : 1)
            .thenComparing(a -> a.isMissedReentry() ? 1 : 0)
            .thenComparing(Appointment::getTokenNumber);

    private final AppointmentRepository appointmentRepository;
    private final DoctorRepository doctorRepository;
    private final StatusAuditLogRepository statusAuditLogRepository;
    private final NotificationRepository notificationRepository;

    @Transactional(readOnly = true)
    public DoctorQueueResponse getDoctorQueue(Long doctorId, LocalDate date, boolean includePatientName) {
        Doctor doctor = getDoctor(doctorId);
        List<Appointment> appointments = appointmentRepository.findByDoctorIdAndAppointmentDate(doctorId, date);
        return buildQueueResponse(doctor, date, appointments, includePatientName);
    }

    @Transactional(readOnly = true)
    public List<DoctorQueueResponse> getPublicWaitingBoard() {
        LocalDate today = LocalDate.now();
        return doctorRepository.findAll()
                .stream()
                .map(doctor -> {
                    List<Appointment> appointments = appointmentRepository
                            .findByDoctorIdAndAppointmentDate(doctor.getId(), today);
                    return buildQueueResponse(doctor, today, appointments, false);
                })
                .toList();
    }

    @Transactional
    public DoctorQueueResponse callNext(Long doctorId, User currentUser) {
        LocalDate today = LocalDate.now();
        Doctor doctor = getDoctor(doctorId);
        List<Appointment> appointments = appointmentRepository.findByDoctorIdAndAppointmentDate(doctorId, today);

        boolean alreadyInConsultation = appointments.stream()
                .anyMatch(a -> a.getStatus() == AppointmentStatus.IN_CONSULTATION);
        if (alreadyInConsultation) {
            throw new IllegalArgumentException("Complete or mark current patient unattended before calling next");
        }

        Appointment next = appointments.stream()
                .filter(a -> a.getStatus() == AppointmentStatus.BOOKED)
                .min(QUEUE_ORDER)
                .orElseThrow(() -> new IllegalArgumentException("No waiting patients in queue"));

        next.setStatus(AppointmentStatus.IN_CONSULTATION);
        next.setCalledAt(LocalDateTime.now());
        appointmentRepository.save(next);

        saveAuditLog(next.getId(), AppointmentStatus.BOOKED, AppointmentStatus.IN_CONSULTATION,
                currentUser.getEmail(), "Called next patient into consultation");
        saveNotification(next.getPatient(), next.getId(), NotificationType.YOUR_TURN,
                "Token #" + next.getTokenNumber() + " — it's your turn! Please proceed to Room " + doctor.getRoomNumber() + ".");

        return buildQueueResponse(doctor, today, appointments, true);
    }

    @Transactional
    public AppointmentResponse completeAppointment(Long appointmentId, User currentUser) {
        Appointment appointment = getAppointment(appointmentId);
        if (appointment.getStatus() != AppointmentStatus.IN_CONSULTATION) {
            throw new IllegalArgumentException("Only an IN_CONSULTATION appointment can be completed");
        }

        appointment.setStatus(AppointmentStatus.COMPLETED);
        appointment.setCompletedAt(LocalDateTime.now());
        appointment = appointmentRepository.save(appointment);

        saveAuditLog(appointment.getId(), AppointmentStatus.IN_CONSULTATION, AppointmentStatus.COMPLETED,
                currentUser.getEmail(), "Consultation completed");

        return Mapper.appointmentToResponse(appointment);
    }

    @Transactional
    public AppointmentResponse markUnattended(Long appointmentId, User currentUser) {
        Appointment appointment = getAppointment(appointmentId);
        AppointmentStatus currentStatus = appointment.getStatus();
        if (currentStatus != AppointmentStatus.IN_CONSULTATION && currentStatus != AppointmentStatus.BOOKED) {
            throw new IllegalArgumentException("Only BOOKED or IN_CONSULTATION appointments can be marked unattended");
        }

        appointment.setStatus(AppointmentStatus.UN_ATTENDED);
        appointment = appointmentRepository.save(appointment);

        saveAuditLog(appointment.getId(), currentStatus, AppointmentStatus.UN_ATTENDED,
                currentUser.getEmail(), "Patient did not attend when called");
        saveNotification(appointment.getPatient(), appointment.getId(), NotificationType.UN_ATTENDED,
                "You missed Token #" + appointment.getTokenNumber() + ". You can re-enter at the end of today's queue once.");

        return Mapper.appointmentToResponse(appointment);
    }

    @Transactional
    public AppointmentResponse requeueAtEnd(Long appointmentId, User currentUser) {
        Appointment appointment = getAppointment(appointmentId);
        verifyOwnerOrStaff(appointment, currentUser);

        if (appointment.getStatus() != AppointmentStatus.UN_ATTENDED) {
            throw new IllegalArgumentException("Only UN_ATTENDED appointments can re-enter the queue");
        }
        if (!appointment.getAppointmentDate().equals(LocalDate.now())) {
            throw new IllegalArgumentException("Re-entry is only allowed on the appointment date");
        }
        if (appointment.isMissedReentry()) {
            throw new IllegalArgumentException("One-time re-entry has already been used for this appointment");
        }

        appointment.setStatus(AppointmentStatus.BOOKED);
        appointment.setMissedReentry(true);
        appointment = appointmentRepository.save(appointment);

        saveAuditLog(appointment.getId(), AppointmentStatus.UN_ATTENDED, AppointmentStatus.BOOKED,
                currentUser.getEmail(), "One-time missed re-entry placed at end of queue");
        saveNotification(appointment.getPatient(), appointment.getId(), NotificationType.REQUEUED,
                "Token #" + appointment.getTokenNumber() + " has been placed at the end of today's queue.");

        return Mapper.appointmentToResponse(appointment);
    }

    private DoctorQueueResponse buildQueueResponse(
            Doctor doctor,
            LocalDate date,
            List<Appointment> appointments,
            boolean includePatientName
    ) {
        TokenQueueItem nowServing = appointments.stream()
                .filter(a -> a.getStatus() == AppointmentStatus.IN_CONSULTATION)
                .findFirst()
                .map(a -> Mapper.toQueueItem(a, includePatientName))
                .orElse(null);

        List<TokenQueueItem> waitingTokens = appointments.stream()
                .filter(a -> a.getStatus() == AppointmentStatus.BOOKED)
                .sorted(QUEUE_ORDER)
                .map(a -> Mapper.toQueueItem(a, includePatientName))
                .toList();

        TokenQueueItem nextUp = waitingTokens.isEmpty() ? null : waitingTokens.get(0);

        List<TokenQueueItem> unattendedTokens = appointments.stream()
                .filter(a -> a.getStatus() == AppointmentStatus.UN_ATTENDED)
                .sorted(Comparator.comparing(Appointment::getTokenNumber))
                .map(a -> Mapper.toQueueItem(a, includePatientName))
                .toList();

        return Mapper.toDoctorQueueResponse(doctor, date, nowServing, nextUp, waitingTokens, unattendedTokens);
    }

    private void verifyOwnerOrStaff(Appointment appointment, User currentUser) {
        boolean isStaff = currentUser.getRole() == Role.RECEPTIONIST || currentUser.getRole() == Role.ADMIN;
        if (isStaff) {
            return;
        }
        User owner = appointment.getPatient().getUser();
        if (owner == null || !owner.getId().equals(currentUser.getId())) {
            throw new IllegalArgumentException("You are not authorized to requeue this appointment");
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

    private Appointment getAppointment(Long appointmentId) {
        return appointmentRepository.findById(appointmentId)
                .orElseThrow(() -> new IllegalArgumentException("Appointment not found"));
    }

    private Doctor getDoctor(Long doctorId) {
        return doctorRepository.findById(doctorId)
                .orElseThrow(() -> new DoctorNotFound("Doctor Not Found"));
    }
}
