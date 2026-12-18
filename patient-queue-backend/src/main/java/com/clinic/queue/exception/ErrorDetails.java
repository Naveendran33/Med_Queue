package com.clinic.queue.exception;

public record ErrorDetails(
        String message,
        String errorCode
) {
}
