package com.jitendra.campusconnect.security;

import com.jitendra.campusconnect.entity.Role;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.JwtParser;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.MalformedJwtException;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import java.time.Instant;
import java.util.Date;
import java.util.Locale;
import java.util.regex.Pattern;
import javax.crypto.SecretKey;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
public class JwtUtil {

    private static final Pattern EMAIL_PATTERN = Pattern.compile(
            "^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9-]+"
            + "(?:\\.[A-Za-z0-9-]+)*\\.[A-Za-z]{2,63}$"
    );

    private static final long CLOCK_SKEW_SECONDS = 30L;

    private final SecretKey signingKey;
    private final JwtParser jwtParser;
    private final long jwtExpiration;

    public JwtUtil(
            @Value("${jwt.secret}") String secretKey,
            @Value("${jwt.expiration}") long jwtExpiration) {

        if (secretKey == null || secretKey.isBlank()) {
            throw new IllegalStateException("JWT secret is not configured.");
        }

        if (jwtExpiration <= 0) {
            throw new IllegalStateException("JWT expiration must be greater than zero.");
        }

        byte[] keyBytes;

        try {
            keyBytes = Decoders.BASE64.decode(secretKey.trim());
        } catch (RuntimeException ex) {
            throw new IllegalStateException(
                    "Invalid JWT secret configuration. "
                    + "Provide a valid Base64-encoded secret key.",
                    ex
            );
        }

        if (keyBytes.length < 32) {
            throw new IllegalStateException(
                    "JWT secret must contain at least 32 decoded bytes."
            );
        }

        this.signingKey = Keys.hmacShaKeyFor(keyBytes);
        this.jwtExpiration = jwtExpiration;

        this.jwtParser = Jwts.parser()
                .verifyWith(this.signingKey)
                .clockSkewSeconds(CLOCK_SKEW_SECONDS)
                .build();
    }

    public String generateToken(String email, Role role) {
        if (role == null) {
            throw new IllegalArgumentException("Role cannot be null.");
        }
        return generateToken(email, role.name());
    }

    public String generateToken(String email, String role) {
        if (email == null || email.isBlank()) {
            throw new IllegalArgumentException("Email cannot be empty.");
        }

        if (role == null || role.isBlank()) {
            throw new IllegalArgumentException("Role cannot be empty.");
        }

        String normalizedEmail = email.trim().toLowerCase(Locale.ROOT);

        if (normalizedEmail.length() > 254
                || !EMAIL_PATTERN.matcher(normalizedEmail).matches()) {
            throw new IllegalArgumentException("Invalid email address.");
        }

        Role validatedRole = validateRole(role);

        Instant now = Instant.now();

        return Jwts.builder()
                .subject(normalizedEmail)
                .claim("role", validatedRole.name())
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plusMillis(jwtExpiration)))
                .signWith(signingKey)
                .compact();
    }

    public Claims extractAllClaims(String token) {
        if (token == null || token.isBlank()) {
            throw new IllegalArgumentException("JWT cannot be empty.");
        }

        Claims claims = jwtParser
                .parseSignedClaims(token.trim())
                .getPayload();

        if (claims.getExpiration() == null) {
            throw new MalformedJwtException("JWT expiration claim is missing.");
        }

        if (claims.getSubject() == null || claims.getSubject().isBlank()) {
            throw new MalformedJwtException("JWT subject is missing.");
        }

        String role = claims.get("role", String.class);

        if (role == null || role.isBlank()) {
            throw new MalformedJwtException("JWT role claim is missing.");
        }

        try {
            validateRole(role);
        } catch (IllegalArgumentException ex) {
            throw new MalformedJwtException("JWT contains an invalid role claim.");
        }

        return claims;
    }

    private Role validateRole(String role) {
        try {
            return Role.valueOf(role.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException ex) {
            throw new IllegalArgumentException("Invalid user role.");
        }
    }

    public String extractEmail(String token) {
        return extractAllClaims(token).getSubject();
    }

    public String extractRole(String token) {
        return extractAllClaims(token).get("role", String.class);
    }

    public boolean isTokenValid(String token) {
        try {
            extractAllClaims(token);
            return true;
        } catch (JwtException | IllegalArgumentException ex) {
            return false;
        }
    }
}