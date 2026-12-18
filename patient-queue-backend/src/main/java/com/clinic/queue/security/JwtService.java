package com.clinic.queue.security;

import com.clinic.queue.entity.User;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;

@Service
public class JwtService {
    @Value("${app.jwt.secret}")
    private String secretKey;

    @Value("${app.jwt.expiration-ms}")
    private long expirationTime;


    private SecretKey getSigningKey(){
        return Keys.hmacShaKeyFor(secretKey.getBytes(StandardCharsets.UTF_8));
    }

    public String generateToken(User user){
        return Jwts.builder().subject(user.getEmail()).claim("role",user.getRole().name()).claim("userId",user.getId()).signWith(getSigningKey()).issuedAt(Date.from(Instant.now())).expiration(Date.from(Instant.now().plusMillis(expirationTime))).compact();
    }

    private Claims parseClaim(String token){
        return Jwts.parser().verifyWith(getSigningKey()).build().parseSignedClaims(token).getPayload();
    }

    public String extractEmail(String token){
        return parseClaim(token).getSubject();
    }

    public boolean isTokenValid(String token,String email){
        return extractEmail(token).equals(email);
    }
}
