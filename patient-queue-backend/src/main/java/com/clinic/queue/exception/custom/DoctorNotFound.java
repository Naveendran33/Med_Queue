package com.clinic.queue.exception.custom;

public class DoctorNotFound extends RuntimeException{
    public DoctorNotFound(String msg){
        super(msg);
    }
}
