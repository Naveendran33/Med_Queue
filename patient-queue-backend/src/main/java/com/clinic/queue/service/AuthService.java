package com.clinic.queue.service;

import com.clinic.queue.dtos.LoginRequest;
import com.clinic.queue.dtos.LoginResponse;
import com.clinic.queue.dtos.RegisterRequest;
import com.clinic.queue.entity.User;
import com.clinic.queue.enums.Role;
import com.clinic.queue.mapper.Mapper;
import com.clinic.queue.repository.UserRepository;
import com.clinic.queue.security.JwtService;
import com.clinic.queue.security.UserPrinciple;
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;
    private final JwtService jwtService;


    public void registerUser(RegisterRequest request){
        String email = request.email().trim().toLowerCase();
        if(userRepository.existsByEmail(email)){
            throw new IllegalArgumentException("Email is already registered");
        }

        User user = new User();
        user.setEmail(email);
        user.setFullName(request.fullName());
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setPhone(request.phone());
        user.setRole(Role.PATIENT);

        userRepository.save(user);
    }

    public LoginResponse login(LoginRequest loginRequest){
        String email = loginRequest.email().toLowerCase();

        Authentication authentication = authenticationManager.authenticate(new UsernamePasswordAuthenticationToken(email,loginRequest.password()));

        User user =((UserPrinciple) authentication.getPrincipal()).getUser();

        String token = jwtService.generateToken(user);

        return Mapper.toLoginResponse(user, token);
    }
}
