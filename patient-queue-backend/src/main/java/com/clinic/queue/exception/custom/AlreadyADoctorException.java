package com.clinic.queue.exception.custom;

public class AlreadyADoctorException extends RuntimeException{
    public AlreadyADoctorException(String msg){
        super(msg);
    }
}
