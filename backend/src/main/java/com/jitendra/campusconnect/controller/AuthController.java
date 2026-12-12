package com.jitendra.campusconnect.controller;

import com.jitendra.campusconnect.dto.AuthResponse;
import com.jitendra.campusconnect.dto.LoginRequest;
import com.jitendra.campusconnect.dto.RegisterRequest;
import com.jitendra.campusconnect.service.AuthException;
import com.jitendra.campusconnect.service.AuthService;
import jakarta.validation.Valid;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Pattern;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private static final Pattern EMAIL_PATTERN =
            Pattern.compile("^[A-Za-z0-9+_.-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$");
    private static final int MIN_PASSWORD_LENGTH = 12;

    private final AuthService authService;

    @PostMapping("/register/initiate")
    public ResponseEntity initiateRegister(
            @Valid @RequestBody RegisterRequest request) {

        authService.initiateRegistration(request);

        return ResponseEntity.ok(Map.of(
                "message",
                "Registration verification initiated. Check your email for the OTP."
        ));
    }

    @PostMapping("/register/verify")
    public ResponseEntity<AuthResponse> verifyRegister(
            @RequestBody(required = false) Map<String, String> body) {

        if (body == null) {
            throw new AuthException("Request body is required.");
        }

        String email = getRequiredEmail(
                body,
                "email",
                "A valid email address is required."
        );
        String emailOtp = getTrimmedValue(body, "emailOtp");

        if (emailOtp == null) {
            throw new AuthException(
                    "Email and email verification code are required."
            );
        }

        AuthResponse response = authService.completeRegistration(
                email,
                emailOtp
        );

        return ResponseEntity.ok(response);
    }

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(
            @Valid @RequestBody LoginRequest request) {

        return ResponseEntity.ok(authService.login(request));
    }

    @PostMapping("/forgot-password")
    public ResponseEntity forgotPassword(
            @RequestBody(required = false) Map<String, String> body) {

        if (body == null) {
            throw new AuthException("Request body is required.");
        }

        String email = getRequiredEmail(
                body,
                "email",
                "A valid email address is required."
        );

        authService.sendForgotPasswordOtp(email);

        return ResponseEntity.ok(Map.of(
                "message",
                "If an account exists for this email, password reset instructions will be sent."
        ));
    }

    @PostMapping("/reset-password")
    public ResponseEntity resetPassword(
            @RequestBody(required = false) Map<String, String> body) {

        if (body == null) {
            throw new AuthException("Request body is required.");
        }

        String email = getRequiredEmail(
                body,
                "email",
                "A valid email address is required."
        );
        String otp = getTrimmedValue(body, "otp");
        String newPassword = getRawRequiredValue(body, "newPassword");

        if (otp == null || newPassword == null) {
            throw new AuthException(
                    "Email, verification code, and new password are required."
            );
        }

        if (newPassword.length() < MIN_PASSWORD_LENGTH) {
            throw new AuthException(
                    "New password must be at least " + MIN_PASSWORD_LENGTH + " characters long."
            );
        }

        authService.resetPassword(email, otp, newPassword);

        return ResponseEntity.ok(Map.of(
                "message",
                "Password updated successfully. You can now sign in."
        ));
    }

    private String getRequiredEmail(
            Map<String, String> body,
            String key,
            String errorMessage) {

        String email = getTrimmedValue(body, key);

        if (email == null) {
            throw new AuthException(errorMessage);
        }

        String normalizedEmail = email.toLowerCase(Locale.ROOT);

        if (!EMAIL_PATTERN.matcher(normalizedEmail).matches()) {
            throw new AuthException(errorMessage);
        }

        return normalizedEmail;
    }

    private String getTrimmedValue(
            Map<String, String> body,
            String key) {

        if (body == null) {
            return null;
        }

        String value = body.get(key);

        if (value == null || value.isBlank()) {
            return null;
        }

        return value.trim();
    }

    private String getRawRequiredValue(
            Map<String, String> body,
            String key) {

        if (body == null) {
            return null;
        }

        String value = body.get(key);

        if (value == null || value.isEmpty()) {
            return null;
        }

        return value;
    }
}