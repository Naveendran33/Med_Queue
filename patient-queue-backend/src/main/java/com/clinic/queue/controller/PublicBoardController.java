package com.clinic.queue.controller;

import com.clinic.queue.dtos.DoctorQueueResponse;
import com.clinic.queue.service.QueueService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/public")
@RequiredArgsConstructor
public class PublicBoardController {

    private final QueueService queueService;

    @GetMapping("/waiting-board")
    public ResponseEntity<List<DoctorQueueResponse>> getWaitingBoard() {
        return ResponseEntity.ok(queueService.getPublicWaitingBoard());
    }
}
