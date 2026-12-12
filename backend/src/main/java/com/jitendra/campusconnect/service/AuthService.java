package com.jitendra.campusconnect.service;

import com.jitendra.campusconnect.dto.AuthResponse;
import com.jitendra.campusconnect.dto.LoginRequest;
import com.jitendra.campusconnect.dto.RegisterRequest;
import com.jitendra.campusconnect.entity.Admin;
import com.jitendra.campusconnect.entity.Recruiter;
import com.jitendra.campusconnect.entity.Role;
import com.jitendra.campusconnect.entity.Student;
import com.jitendra.campusconnect.entity.SuperAdmin;
import com.jitendra.campusconnect.repository.AdminRepository;
import com.jitendra.campusconnect.repository.RecruiterRepository;
import com.jitendra.campusconnect.repository.StudentRepository;
import com.jitendra.campusconnect.repository.SuperAdminRepository;
import com.jitendra.campusconnect.security.EmailSecurityValidator;
import com.jitendra.campusconnect.security.JwtUtil;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Slf4j
public class AuthService {

    private final SuperAdminRepository superAdminRepository;
    private final AdminRepository adminRepository;
    private final RecruiterRepository recruiterRepository;
    private final StudentRepository studentRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtil jwtUtil;
    private final EmailService emailService;

    private static final int OTP_LENGTH = 6;
    private static final int MAX_OTP_ATTEMPTS = 5;
    private static final int OTP_VALIDITY_MINUTES = 10;

    private static final int MAX_OTP_REQUESTS_PER_WINDOW = 3;
    private static final int OTP_COOLDOWN_SECONDS = 60;
    private static final int OTP_WINDOW_MINUTES = 60;

    private record RegistrationData(
            String firstName,
            String lastName,
            String email,
            String phoneNumber,
            String encodedPassword,
            Role role,
            String rollNumber,
            String branch,
            Double cgpa,
            String skills,
            String companyName
    ) {
        String fullName() {
            String f = firstName == null ? "" : firstName.trim();
            String l = lastName == null ? "" : lastName.trim();
            return (f + " " + l).trim();
        }
    }

    private record PendingRegistration(
            RegistrationData data,
            String encodedEmailOtp,
            LocalDateTime expiresAt,
            int failedAttempts
    ) {}

    private record OtpRequestWindow(
            int requests,
            LocalDateTime windowExpiresAt,
            LocalDateTime nextAllowedAt
    ) {}

    private record ResetAttemptWindow(
            int attempts,
            LocalDateTime expiresAt
    ) {}

    private sealed interface LocatedAccount
            permits SuperAdminAccount, AdminAccount, RecruiterAccount, StudentAccount {
        Long id();
        String firstName();
        String lastName();
        String fullName();
        String email();
        String phoneNumber();
        String password();
        Role role();
        boolean blocked();
        String resetOtp();
        LocalDateTime resetOtpExpiry();
        void setResetOtp(String otp);
        void setResetOtpExpiry(LocalDateTime expiry);
        void setPassword(String encodedPassword);
        void save();
    }

    private record SuperAdminAccount(SuperAdmin entity, SuperAdminRepository repo)
            implements LocatedAccount {
        public Long id() { return entity.getId(); }
        public String firstName() { return entity.getFirstName(); }
        public String lastName() { return entity.getLastName(); }
        public String fullName() { return entity.getFullName(); }
        public String email() { return entity.getEmail(); }
        public String phoneNumber() { return entity.getPhoneNumber(); }
        public String password() { return entity.getPassword(); }
        public Role role() { return Role.SUPER_ADMIN; }
        public boolean blocked() { return false; }
        public String resetOtp() { return entity.getResetOtp(); }
        public LocalDateTime resetOtpExpiry() { return entity.getResetOtpExpiry(); }
        public void setResetOtp(String otp) { entity.setResetOtp(otp); }
        public void setResetOtpExpiry(LocalDateTime expiry) { entity.setResetOtpExpiry(expiry); }
        public void setPassword(String encodedPassword) { entity.setPassword(encodedPassword); }
        public void save() { repo.save(entity); }
    }

    private record AdminAccount(Admin entity, AdminRepository repo)
            implements LocatedAccount {
        public Long id() { return entity.getId(); }
        public String firstName() { return entity.getFirstName(); }
        public String lastName() { return entity.getLastName(); }
        public String fullName() { return entity.getFullName(); }
        public String email() { return entity.getEmail(); }
        public String phoneNumber() { return entity.getPhoneNumber(); }
        public String password() { return entity.getPassword(); }
        public Role role() { return Role.ADMIN; }
        public boolean blocked() { return entity.isBlocked(); }
        public String resetOtp() { return entity.getResetOtp(); }
        public LocalDateTime resetOtpExpiry() { return entity.getResetOtpExpiry(); }
        public void setResetOtp(String otp) { entity.setResetOtp(otp); }
        public void setResetOtpExpiry(LocalDateTime expiry) { entity.setResetOtpExpiry(expiry); }
        public void setPassword(String encodedPassword) { entity.setPassword(encodedPassword); }
        public void save() { repo.save(entity); }
    }

    private record RecruiterAccount(Recruiter entity, RecruiterRepository repo)
            implements LocatedAccount {
        public Long id() { return entity.getId(); }
        public String firstName() { return entity.getFirstName(); }
        public String lastName() { return entity.getLastName(); }
        public String fullName() { return entity.getFullName(); }
        public String email() { return entity.getEmail(); }
        public String phoneNumber() { return entity.getPhoneNumber(); }
        public String password() { return entity.getPassword(); }
        public Role role() { return Role.RECRUITER; }
        public boolean blocked() { return entity.isBlocked(); }
        public String resetOtp() { return entity.getResetOtp(); }
        public LocalDateTime resetOtpExpiry() { return entity.getResetOtpExpiry(); }
        public void setResetOtp(String otp) { entity.setResetOtp(otp); }
        public void setResetOtpExpiry(LocalDateTime expiry) { entity.setResetOtpExpiry(expiry); }
        public void setPassword(String encodedPassword) { entity.setPassword(encodedPassword); }
        public void save() { repo.save(entity); }
    }

    private record StudentAccount(Student entity, StudentRepository repo)
            implements LocatedAccount {
        public Long id() { return entity.getId(); }
        public String firstName() { return entity.getFirstName(); }
        public String lastName() { return entity.getLastName(); }
        public String fullName() { return entity.getFullName(); }
        public String email() { return entity.getEmail(); }
        public String phoneNumber() { return entity.getPhoneNumber(); }
        public String password() { return entity.getPassword(); }
        public Role role() { return Role.STUDENT; }
        public boolean blocked() { return entity.isBlocked(); }
        public String resetOtp() { return entity.getResetOtp(); }
        public LocalDateTime resetOtpExpiry() { return entity.getResetOtpExpiry(); }
        public void setResetOtp(String otp) { entity.setResetOtp(otp); }
        public void setResetOtpExpiry(LocalDateTime expiry) { entity.setResetOtpExpiry(expiry); }
        public void setPassword(String encodedPassword) { entity.setPassword(encodedPassword); }
        public void save() { repo.save(entity); }
    }

    private final Map<String, PendingRegistration> pendingSignups =
            new ConcurrentHashMap<>();

    private final Map<String, OtpRequestWindow> registrationRequests =
            new ConcurrentHashMap<>();

    private final Map<String, OtpRequestWindow> forgotPasswordRequests =
            new ConcurrentHashMap<>();

    private final Map<String, ResetAttemptWindow> resetAttempts =
            new ConcurrentHashMap<>();

    private final SecureRandom random = new SecureRandom();

    private String normalizeEmail(String email) {
        if (email == null || email.isBlank()) {
            throw new AuthException("Email is required.");
        }
        return email.trim().toLowerCase(Locale.ROOT);
    }

    public static String sanitizeAndTitleCaseName(String rawName, String fieldLabel) {
        if (rawName == null) {
            throw new AuthException(fieldLabel + " is required.");
        }

        String lettersOnly = rawName
                .replaceAll("[^A-Za-z ]", " ")
                .trim()
                .replaceAll("\\s+", " ");

        if (lettersOnly.length() < 1) {
            throw new AuthException(fieldLabel + " must contain only letters.");
        }

        StringBuilder result = new StringBuilder();
        for (String word : lettersOnly.split(" ")) {
            if (!result.isEmpty()) {
                result.append(' ');
            }
            result.append(Character.toUpperCase(word.charAt(0)));
            if (word.length() > 1) {
                result.append(word.substring(1).toLowerCase(Locale.ROOT));
            }
        }
        return result.toString();
    }

    private String resolveFirstName(RegisterRequest request) {
        if (request.getFirstName() != null && !request.getFirstName().isBlank()) {
            return sanitizeAndTitleCaseName(request.getFirstName(), "First name");
        }
        if (request.getFullName() != null && !request.getFullName().isBlank()) {
            String sanitizedFull = sanitizeAndTitleCaseName(request.getFullName(), "Full name");
            int spaceIdx = sanitizedFull.indexOf(' ');
            return spaceIdx > 0 ? sanitizedFull.substring(0, spaceIdx) : sanitizedFull;
        }
        throw new AuthException("First name is required.");
    }

    private String resolveLastName(RegisterRequest request) {
        if (request.getLastName() != null && !request.getLastName().isBlank()) {
            return sanitizeAndTitleCaseName(request.getLastName(), "Last name");
        }
        if (request.getFullName() != null && !request.getFullName().isBlank()) {
            String sanitizedFull = sanitizeAndTitleCaseName(request.getFullName(), "Full name");
            int spaceIdx = sanitizedFull.indexOf(' ');
            if (spaceIdx > 0 && spaceIdx + 1 < sanitizedFull.length()) {
                return sanitizedFull.substring(spaceIdx + 1).trim();
            }
        }
        throw new AuthException("Last name is required.");
    }

    private boolean emailExistsInAnyTable(String email) {
        return superAdminRepository.existsByEmailIgnoreCase(email)
                || adminRepository.existsByEmailIgnoreCase(email)
                || recruiterRepository.existsByEmailIgnoreCase(email)
                || studentRepository.existsByEmailIgnoreCase(email);
    }

    private boolean phoneExistsInAnyTable(String phone) {
        return superAdminRepository.existsByPhoneNumber(phone)
                || adminRepository.existsByPhoneNumber(phone)
                || recruiterRepository.existsByPhoneNumber(phone)
                || studentRepository.existsByPhoneNumber(phone);
    }

    private LocatedAccount findAccountByEmail(String email) {
        return superAdminRepository.findByEmailIgnoreCase(email)
                .<LocatedAccount>map(sa -> new SuperAdminAccount(sa, superAdminRepository))
                .or(() -> adminRepository.findByEmailIgnoreCase(email)
                        .map(a -> new AdminAccount(a, adminRepository)))
                .or(() -> recruiterRepository.findByEmailIgnoreCase(email)
                        .map(r -> new RecruiterAccount(r, recruiterRepository)))
                .or(() -> studentRepository.findByEmailIgnoreCase(email)
                        .map(s -> new StudentAccount(s, studentRepository)))
                .orElse(null);
    }

    private String generateOtp() {
        return String.format(
                Locale.ROOT,
                "%0" + OTP_LENGTH + "d",
                random.nextInt(1_000_000)
        );
    }

    private void removeExpiredData() {
        LocalDateTime now = LocalDateTime.now();
        pendingSignups.entrySet().removeIf(entry -> !entry.getValue().expiresAt().isAfter(now));
        registrationRequests.entrySet().removeIf(entry -> !entry.getValue().windowExpiresAt().isAfter(now));
        forgotPasswordRequests.entrySet().removeIf(entry -> !entry.getValue().windowExpiresAt().isAfter(now));
        resetAttempts.entrySet().removeIf(entry -> !entry.getValue().expiresAt().isAfter(now));
    }

    private OtpRequestWindow buildNextOtpWindow(
            Map<String, OtpRequestWindow> store,
            String email,
            String limitExceededMessage) {

        LocalDateTime now = LocalDateTime.now();
        OtpRequestWindow window = store.get(email);

        if (window == null || !window.windowExpiresAt().isAfter(now)) {
            return new OtpRequestWindow(
                    1,
                    now.plusMinutes(OTP_WINDOW_MINUTES),
                    now.plusSeconds(OTP_COOLDOWN_SECONDS)
            );
        }

        if (window.requests() >= MAX_OTP_REQUESTS_PER_WINDOW) {
            throw new AuthException(limitExceededMessage);
        }

        if (window.nextAllowedAt().isAfter(now)) {
            throw new AuthException("Please wait before requesting another verification code.");
        }

        return new OtpRequestWindow(
                window.requests() + 1,
                window.windowExpiresAt(),
                now.plusSeconds(OTP_COOLDOWN_SECONDS)
        );
    }

    public synchronized void initiateRegistration(RegisterRequest request) {
        if (request == null) {
            throw new AuthException("Registration details are required.");
        }

        removeExpiredData();

        if (request.getRole() == null) {
            throw new AuthException("Account role is required.");
        }

        if (request.getRole() == Role.ADMIN || request.getRole() == Role.SUPER_ADMIN) {
            throw new AuthException("Privileged accounts cannot be self-registered.");
        }

        String sanitizedFirstName = resolveFirstName(request);
        String sanitizedLastName = resolveLastName(request);
        String normalizedEmail = normalizeEmail(request.getEmail());

        if (request.getPhoneNumber() == null || request.getPhoneNumber().isBlank()) {
            throw new AuthException("Phone number is required.");
        }

        String normalizedPhone = request.getPhoneNumber().trim();

        EmailSecurityValidator.validateEmail(normalizedEmail, request.getRole());
        EmailSecurityValidator.validatePhone(normalizedPhone);
        EmailSecurityValidator.validatePassword(request.getPassword());

        if (emailExistsInAnyTable(normalizedEmail)) {
            throw new AuthException("This email is already registered.");
        }

        if (phoneExistsInAnyTable(normalizedPhone)) {
            throw new AuthException("This phone number is already registered.");
        }

        String normalizedSkills = request.getSkills() != null
                ? request.getSkills().trim()
                : null;

        if (normalizedSkills != null && normalizedSkills.length() > 4000) {
            throw new AuthException("Skills information cannot exceed 4000 characters.");
        }

        String normalizedRoll = null;
        String normalizedBranch = null;
        String normalizedCompany = null;

        if (request.getRole() == Role.STUDENT) {
            if (request.getRollNumber() == null || request.getRollNumber().isBlank()) {
                throw new AuthException("Roll number is required for students.");
            }

            normalizedRoll = request.getRollNumber().trim().toUpperCase(Locale.ROOT);
            if (normalizedRoll.length() > 50) {
                throw new AuthException("Roll number cannot exceed 50 characters.");
            }

            if (studentRepository.existsByRollNumberIgnoreCase(normalizedRoll)) {
                throw new AuthException("This roll number is already registered.");
            }

            if (request.getBranch() == null || request.getBranch().isBlank()) {
                throw new AuthException("Branch is required for students.");
            }

            normalizedBranch = request.getBranch().trim().toUpperCase(Locale.ROOT);
            if (normalizedBranch.length() > 100) {
                throw new AuthException("Branch cannot exceed 100 characters.");
            }

            if (request.getCgpa() == null
                    || !Double.isFinite(request.getCgpa())
                    || request.getCgpa() < 0.0
                    || request.getCgpa() > 10.0) {
                throw new AuthException("CGPA must be between 0.0 and 10.0.");
            }
        }

        if (request.getRole() == Role.RECRUITER) {
            if (request.getCompanyName() == null || request.getCompanyName().isBlank()) {
                throw new AuthException("Company name is required for hiring partners.");
            }

            normalizedCompany = request.getCompanyName().trim();
            if (normalizedCompany.length() > 150) {
                throw new AuthException("Company name cannot exceed 150 characters.");
            }
        }

        OtpRequestWindow nextWindow = buildNextOtpWindow(
                registrationRequests,
                normalizedEmail,
                "Too many registration OTP requests. Please try again later."
        );

        String emailOtp = generateOtp();

        RegistrationData registrationData = new RegistrationData(
                sanitizedFirstName,
                sanitizedLastName,
                normalizedEmail,
                normalizedPhone,
                passwordEncoder.encode(request.getPassword()),
                request.getRole(),
                normalizedRoll,
                normalizedBranch,
                request.getRole() == Role.STUDENT ? request.getCgpa() : null,
                normalizedSkills,
                normalizedCompany
        );

        PendingRegistration pending = new PendingRegistration(
                registrationData,
                passwordEncoder.encode(emailOtp),
                LocalDateTime.now().plusMinutes(OTP_VALIDITY_MINUTES),
                0
        );

        emailService.sendOtpEmail(
                normalizedEmail,
                registrationData.fullName(),
                emailOtp,
                "Account Registration"
        );

        registrationRequests.put(normalizedEmail, nextWindow);
        pendingSignups.put(normalizedEmail, pending);

        log.info("Registration verification initiated for {}", normalizedEmail);
    }

    @Transactional
    public synchronized AuthResponse completeRegistration(String email, String emailOtp) {
        if (email == null || email.isBlank()
                || emailOtp == null || emailOtp.isBlank()) {
            throw new AuthException("Email and email verification code are required.");
        }

        String normalizedEmail = normalizeEmail(email);
        PendingRegistration pending = pendingSignups.get(normalizedEmail);

        if (pending == null) {
            throw new AuthException(
                    "No pending verification found. Please submit the registration form again."
            );
        }

        if (!pending.expiresAt().isAfter(LocalDateTime.now())) {
            pendingSignups.remove(normalizedEmail);
            throw new AuthException("Verification code expired. Please register again.");
        }

        boolean emailMatches = passwordEncoder.matches(
                emailOtp.trim(),
                pending.encodedEmailOtp()
        );

        if (!emailMatches) {
            int failedAttempts = pending.failedAttempts() + 1;

            if (failedAttempts >= MAX_OTP_ATTEMPTS) {
                pendingSignups.remove(normalizedEmail);
                throw new AuthException(
                        "Too many incorrect verification attempts. Please register again."
                );
            }

            pendingSignups.put(
                    normalizedEmail,
                    new PendingRegistration(
                            pending.data(),
                            pending.encodedEmailOtp(),
                            pending.expiresAt(),
                            failedAttempts
                    )
            );

            throw new AuthException(
                    "Invalid verification code. Attempts remaining: "
                    + (MAX_OTP_ATTEMPTS - failedAttempts)
            );
        }

        RegistrationData data = pending.data();

        if (emailExistsInAnyTable(data.email()) || phoneExistsInAnyTable(data.phoneNumber())) {
            pendingSignups.remove(normalizedEmail);
            throw new AuthException("Email or phone number is already registered.");
        }

        if (data.rollNumber() != null
                && studentRepository.existsByRollNumberIgnoreCase(data.rollNumber())) {
            pendingSignups.remove(normalizedEmail);
            throw new AuthException("This roll number is already registered.");
        }

        try {
            AuthResponse response;
            if (data.role() == Role.RECRUITER) {
                Recruiter saved = recruiterRepository.save(Recruiter.builder()
                        .firstName(data.firstName())
                        .lastName(data.lastName())
                        .email(data.email())
                        .phoneNumber(data.phoneNumber())
                        .password(data.encodedPassword())
                        .companyName(data.companyName())
                        .skills(data.skills())
                        .blocked(false)
                        .build());

                response = AuthResponse.builder()
                        .token(jwtUtil.generateToken(saved.getEmail(), Role.RECRUITER.name()))
                        .id(saved.getId())
                        .fullName(saved.getFullName())
                        .email(saved.getEmail())
                        .phoneNumber(saved.getPhoneNumber())
                        .role(Role.RECRUITER.name())
                        .build();
            } else {
                Student saved = studentRepository.save(Student.builder()
                        .firstName(data.firstName())
                        .lastName(data.lastName())
                        .email(data.email())
                        .phoneNumber(data.phoneNumber())
                        .password(data.encodedPassword())
                        .rollNumber(data.rollNumber())
                        .branch(data.branch())
                        .cgpa(data.cgpa())
                        .skills(data.skills())
                        .blocked(false)
                        .profileChangeStatus("NONE")
                        .build());

                response = AuthResponse.builder()
                        .token(jwtUtil.generateToken(saved.getEmail(), Role.STUDENT.name()))
                        .id(saved.getId())
                        .fullName(saved.getFullName())
                        .email(saved.getEmail())
                        .phoneNumber(saved.getPhoneNumber())
                        .role(Role.STUDENT.name())
                        .build();
            }

            pendingSignups.remove(normalizedEmail);
            registrationRequests.remove(normalizedEmail);
            return response;
        } catch (DataIntegrityViolationException ex) {
            pendingSignups.remove(normalizedEmail);
            throw new AuthException("Email, phone number, or roll number is already registered.");
        }
    }

    @Deprecated
    @Transactional
    public AuthResponse completeRegistration(
            String email,
            String emailOtp,
            String ignoredPhoneOtp) {
        return completeRegistration(email, emailOtp);
    }

    public AuthResponse login(LoginRequest request) {
        if (request == null
                || request.getEmail() == null
                || request.getEmail().isBlank()
                || request.getPassword() == null
                || request.getPassword().isBlank()) {
            throw new AuthException("Email and password are required.");
        }

        String normalizedEmail = normalizeEmail(request.getEmail());
        LocatedAccount account = findAccountByEmail(normalizedEmail);

        if (account == null) {
            throw new AuthException("Invalid email or password.");
        }

        if (account.blocked()) {
            throw new AuthException(
                    "Your account has been suspended by the Placement Cell. Contact admin for assistance."
            );
        }

        if (account.role() == null) {
            throw new AuthException(
                    "Your account role is not configured. Contact admin for assistance."
            );
        }

        if (!passwordEncoder.matches(request.getPassword(), account.password())) {
            throw new AuthException("Invalid email or password.");
        }

        String token = jwtUtil.generateToken(account.email(), account.role().name());

        return AuthResponse.builder()
                .token(token)
                .id(account.id())
                .fullName(account.fullName())
                .email(account.email())
                .phoneNumber(account.phoneNumber())
                .role(account.role().name())
                .build();
    }

    @Transactional
    public synchronized void sendForgotPasswordOtp(String email) {
        removeExpiredData();

        String normalizedEmail = normalizeEmail(email);

        OtpRequestWindow nextWindow = buildNextOtpWindow(
                forgotPasswordRequests,
                normalizedEmail,
                "Too many password reset requests. Please try again later."
        );

        forgotPasswordRequests.put(normalizedEmail, nextWindow);

        LocatedAccount account = findAccountByEmail(normalizedEmail);
        if (account == null || account.blocked()) {
            return;
        }

        String otp = generateOtp();
        account.setResetOtp(passwordEncoder.encode(otp));
        account.setResetOtpExpiry(LocalDateTime.now().plusMinutes(OTP_VALIDITY_MINUTES));
        account.save();

        resetAttempts.remove(normalizedEmail);

        emailService.sendOtpEmail(
                account.email(),
                account.fullName(),
                otp,
                "Password Reset"
        );
    }

    @Transactional
    public synchronized void resetPassword(String email, String otp, String newPassword) {
        if (email == null || email.isBlank()
                || otp == null || otp.isBlank()
                || newPassword == null || newPassword.isBlank()) {
            throw new AuthException("Email, verification code, and new password are required.");
        }

        removeExpiredData();

        String normalizedEmail = normalizeEmail(email);
        EmailSecurityValidator.validatePassword(newPassword);

        LocatedAccount account = findAccountByEmail(normalizedEmail);
        if (account == null || account.blocked()) {
            throw new AuthException("Invalid or expired verification code.");
        }

        if (account.resetOtp() == null
                || account.resetOtpExpiry() == null
                || !account.resetOtpExpiry().isAfter(LocalDateTime.now())) {
            throw new AuthException("Invalid or expired verification code. Request a new one.");
        }

        boolean otpMatches = passwordEncoder.matches(otp.trim(), account.resetOtp());

        if (!otpMatches) {
            LocalDateTime now = LocalDateTime.now();
            ResetAttemptWindow updatedWindow = resetAttempts.compute(
                    normalizedEmail,
                    (key, existing) -> {
                        if (existing == null || !existing.expiresAt().isAfter(now)) {
                            return new ResetAttemptWindow(1, now.plusMinutes(OTP_VALIDITY_MINUTES));
                        }
                        return new ResetAttemptWindow(existing.attempts() + 1, existing.expiresAt());
                    }
            );

            if (updatedWindow.attempts() >= MAX_OTP_ATTEMPTS) {
                account.setResetOtp(null);
                account.setResetOtpExpiry(null);
                account.save();
                resetAttempts.remove(normalizedEmail);

                throw new AuthException(
                        "Too many incorrect verification attempts. Request a new password reset code."
                );
            }

            throw new AuthException(
                    "Invalid verification code. Attempts remaining: "
                    + (MAX_OTP_ATTEMPTS - updatedWindow.attempts())
            );
        }

        account.setPassword(passwordEncoder.encode(newPassword));
        account.setResetOtp(null);
        account.setResetOtpExpiry(null);
        account.save();

        resetAttempts.remove(normalizedEmail);
        forgotPasswordRequests.remove(normalizedEmail);

        log.info("Password reset completed for account {}", normalizedEmail);
    }
}