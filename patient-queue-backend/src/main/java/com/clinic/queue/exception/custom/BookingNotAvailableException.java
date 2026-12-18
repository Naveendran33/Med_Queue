package com.clinic.queue.exception.custom;

public class BookingNotAvailableException extends RuntimeException{
    public BookingNotAvailableException(String msg){
        super(msg);
    }
}
