package com.clinic.queue.service;

import com.clinic.queue.dtos.NotificationResponse;
import com.clinic.queue.entity.Notification;
import com.clinic.queue.entity.User;
import com.clinic.queue.mapper.Mapper;
import com.clinic.queue.repository.NotificationRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class NotificationService {

    private final NotificationRepository notificationRepository;

    @Transactional(readOnly = true)
    public List<NotificationResponse> getMyNotifications(User currentUser) {
        return notificationRepository.findByPatientUserIdOrderByCreatedAtDesc(currentUser.getId())
                .stream()
                .map(Mapper::notificationToResponse)
                .toList();
    }

    @Transactional
    public NotificationResponse markAsRead(Long notificationId, User currentUser) {
        Notification notification = notificationRepository.findById(notificationId)
                .orElseThrow(() -> new IllegalArgumentException("Notification not found"));

        User owner = notification.getPatient().getUser();
        if (owner == null || !owner.getId().equals(currentUser.getId())) {
            throw new IllegalArgumentException("You are not authorized to update this notification");
        }

        notification.setReadFlag(true);
        notification = notificationRepository.save(notification);
        return Mapper.notificationToResponse(notification);
    }
}
