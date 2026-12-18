package com.clinic.queue.repository;

import com.clinic.queue.entity.Notification;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface NotificationRepository extends JpaRepository<Notification, Long> {
    List<Notification> findByPatientUserIdOrderByCreatedAtDesc(Long userId);
}
