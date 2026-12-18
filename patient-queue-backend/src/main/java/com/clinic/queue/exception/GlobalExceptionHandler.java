package com.clinic.queue.exception;

import com.clinic.queue.exception.custom.AlreadyADoctorException;
import com.clinic.queue.exception.custom.BookingNotAvailableException;
import com.clinic.queue.exception.custom.DoctorNotFound;
import com.clinic.queue.exception.custom.UserNotFoundException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

import java.util.HashMap;
import java.util.Map;

@RestControllerAdvice
public class GlobalExceptionHandler {

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String,String>> methodArgumentNotValidExceptionHandler(MethodArgumentNotValidException ex){
        Map<String,String> errors = new HashMap<>();
        ex.getBindingResult().getFieldErrors().forEach(e -> errors.put(e.getField(),e.getDefaultMessage()));
       return new ResponseEntity<>(errors,HttpStatus.BAD_REQUEST);
    }


    @ExceptionHandler(BadCredentialsException.class)
    public ResponseEntity<ErrorDetails> badCredentialsExceptionHandler(BadCredentialsException ex){
        return new ResponseEntity<>(new ErrorDetails(ex.getMessage(), HttpStatusCode.valueOf(401).toString()),HttpStatus.UNAUTHORIZED);
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<ErrorDetails> illegalArgumentExceptionHandler(IllegalArgumentException ex){
        return new ResponseEntity<>(new ErrorDetails(ex.getMessage(),HttpStatus.CONFLICT.toString()),HttpStatus.CONFLICT);
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<ErrorDetails> dataIntegrityViolationExceptionHandler(DataIntegrityViolationException ex){
        return new ResponseEntity<>(new ErrorDetails("Duplicate or invalid record",HttpStatus.CONFLICT.toString()),HttpStatus.CONFLICT);
    }

    @ExceptionHandler(NoResourceFoundException.class)
    public ResponseEntity<ErrorDetails> noResourceFoundExceptionHandler(NoResourceFoundException ex){
        return new ResponseEntity<>(new ErrorDetails(ex.getMessage(),HttpStatus.NOT_FOUND.toString()),HttpStatus.NOT_FOUND);
    }

    @ExceptionHandler(AlreadyADoctorException.class)
    public ResponseEntity<ErrorDetails> alreadyADoctorExceptionExceptionHandler(AlreadyADoctorException ex){
        return new ResponseEntity<>(new ErrorDetails(ex.getMessage(),HttpStatus.CONFLICT.toString()),HttpStatus.CONFLICT);
    }

    @ExceptionHandler(UserNotFoundException.class)
    public ResponseEntity<ErrorDetails> userNotFoundExceptionHandler(UserNotFoundException ex){
        return new ResponseEntity<>(new ErrorDetails(ex.getMessage(),HttpStatus.NOT_FOUND.toString()),HttpStatus.NOT_FOUND);
    }

    @ExceptionHandler(DoctorNotFound.class)
    public ResponseEntity<ErrorDetails> doctorNotFoundExceptionHandler(DoctorNotFound ex){
        return new ResponseEntity<>(new ErrorDetails(ex.getMessage(),HttpStatus.NOT_FOUND.toString()),HttpStatus.NOT_FOUND);
    }

    @ExceptionHandler(BookingNotAvailableException.class)
    public ResponseEntity<ErrorDetails> bookingNotAvailableExceptionHandler(BookingNotAvailableException ex){
        return new ResponseEntity<>(new ErrorDetails(ex.getMessage(),HttpStatus.CONFLICT.toString()),HttpStatus.CONFLICT);
    }

    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<ErrorDetails> typeMismatchExceptionHandler(MethodArgumentTypeMismatchException ex){
        return new ResponseEntity<>(new ErrorDetails("Invalid value for parameter: " + ex.getName(), HttpStatus.BAD_REQUEST.toString()), HttpStatus.BAD_REQUEST);
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ErrorDetails> unreadableBodyExceptionHandler(HttpMessageNotReadableException ex){
        return new ResponseEntity<>(new ErrorDetails("Invalid or malformed request body", HttpStatus.BAD_REQUEST.toString()), HttpStatus.BAD_REQUEST);
    }

    






}
