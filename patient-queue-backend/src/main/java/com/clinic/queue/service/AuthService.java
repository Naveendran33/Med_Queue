package com.clinic.queue.service;

import com.clinic.queue.dtos.LoginRequest;
import com.clinic.queue.dtos.LoginResponse;
import com.clinic.queue.dtos.RegisterRequest;
import com.clinic.queue.dtos.UserResponse;
import com.clinic.queue.entity.User;
import com.clinic.queue.enums.Role;
import com.clinic.queue.exception.custom.UserNotFoundException;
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
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;
    private final JwtService jwtService;


    public void registerUser(RegisterRequest request){
        registerAccount(request, Role.PATIENT);
    }

    /** Creates a new staff user with the RECEPTIONIST role for admin onboarding. */
    @Transactional
    public UserResponse createReceptionist(RegisterRequest request){
        User user = registerAccount(request, Role.RECEPTIONIST);
        return Mapper.toUserResponse(user);
    }

    /** Promotes an existing PATIENT user to RECEPTIONIST without overwriting doctors or admins. */
    @Transactional
    public UserResponse promoteToReceptionist(Long userId){
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new UserNotFoundException("User not found"));

        if(user.getRole() == Role.RECEPTIONIST){
            throw new IllegalArgumentException("User is already a receptionist");
        }
        if(user.getRole() != Role.PATIENT){
            throw new IllegalArgumentException("Only a patient account can be promoted to receptionist");
        }

        user.setRole(Role.RECEPTIONIST);
        user = userRepository.save(user);
        return Mapper.toUserResponse(user);
    }

    /** Lists all users currently assigned the RECEPTIONIST role. */
    @Transactional(readOnly = true)
    public List<UserResponse> getReceptionists(){
        return userRepository.findAllByRole(Role.RECEPTIONIST)
                .stream()
                .map(Mapper::toUserResponse)
                .toList();
    }

    private User registerAccount(RegisterRequest request, Role role){
        String email = request.email().trim().toLowerCase();
        if(userRepository.existsByEmail(email)){
            throw new IllegalArgumentException("Email is already registered");
        }

        User user = new User();
        user.setEmail(email);
        user.setFullName(request.fullName());
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setPhone(request.phone());
        user.setRole(role);

        return userRepository.save(user);
    }

    public LoginResponse login(LoginRequest loginRequest){
        String email = loginRequest.email().toLowerCase();

        Authentication authentication = authenticationManager.authenticate(new UsernamePasswordAuthenticationToken(email,loginRequest.password()));

        User user =((UserPrinciple) authentication.getPrincipal()).getUser();

        String token = jwtService.generateToken(user);

        return Mapper.toLoginResponse(user, token);
    }
}
