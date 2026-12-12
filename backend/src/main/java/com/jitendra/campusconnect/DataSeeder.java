package com.jitendra.campusconnect;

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
import com.jitendra.campusconnect.service.AuthException;
import java.util.Locale;
import java.util.regex.Pattern;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class DataSeeder implements CommandLineRunner {

    private static final Logger logger =
            LoggerFactory.getLogger(DataSeeder.class);

    private static final Pattern BASIC_EMAIL_PATTERN = Pattern.compile(
            "^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64}@"
            + "[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?"
            + "(?:\\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)*"
            + "\\.[A-Za-z]{2,63}$"
    );

    private final SuperAdminRepository superAdminRepository;
    private final AdminRepository adminRepository;
    private final RecruiterRepository recruiterRepository;
    private final StudentRepository studentRepository;
    private final PasswordEncoder passwordEncoder;

    @Value("${app.super-admin.email:}")
    private String superAdminEmail;

    @Value("${app.super-admin.password:}")
    private String superAdminPassword;

    @Value("${app.super-admin.first-name:Bellamkonda}")
    private String superAdminFirstName;

    @Value("${app.super-admin.last-name:Jitendra Gopi}")
    private String superAdminLastName;

    @Value("${app.super-admin.phone:}")
    private String superAdminPhone;

    @Value("${app.admin.email:}")
    private String adminEmail;

    @Value("${app.admin.password:}")
    private String adminPassword;

    @Value("${app.admin.first-name:Placement}")
    private String adminFirstName;

    @Value("${app.admin.last-name:Officer}")
    private String adminLastName;

    @Value("${app.admin.phone:}")
    private String adminPhone;

    @Override
    public void run(String... args) {
        seedSuperAdmin();
        seedAdmin();
    }

    private void seedSuperAdmin() {
        if (superAdminEmail == null || superAdminEmail.isBlank()
                || superAdminPassword == null || superAdminPassword.isBlank()) {
            logger.warn(
                    "SUPER_ADMIN account was not seeded. Configure APP_SUPER_ADMIN_EMAIL "
                    + "and APP_SUPER_ADMIN_PASSWORD to create it."
            );
            return;
        }

        String normalizedEmail = superAdminEmail.trim().toLowerCase(Locale.ROOT);
        if (normalizedEmail.length() > 254
                || !BASIC_EMAIL_PATTERN.matcher(normalizedEmail).matches()) {
            logger.error(
                    "SUPER_ADMIN account was not seeded: APP_SUPER_ADMIN_EMAIL is not a valid email address."
            );
            return;
        }

        String resolvedFirst = (superAdminFirstName == null || superAdminFirstName.isBlank())
                ? "Bellamkonda"
                : superAdminFirstName.trim();
        String resolvedLast = (superAdminLastName == null || superAdminLastName.isBlank())
                ? "Jitendra Gopi"
                : superAdminLastName.trim();

        if (resolvedFirst.length() > 75 || resolvedLast.length() > 75) {
            logger.error("SUPER_ADMIN account was not seeded: name exceeds column length.");
            return;
        }

        String normalizedPhone = (superAdminPhone == null || superAdminPhone.isBlank())
                ? null
                : superAdminPhone.trim();

        try {
            EmailSecurityValidator.validatePassword(superAdminPassword);
            if (normalizedPhone != null) {
                EmailSecurityValidator.validatePhone(normalizedPhone);
            }
        } catch (AuthException ex) {
            logger.error("SUPER_ADMIN account was not seeded: {}", ex.getMessage());
            return;
        }

        if (emailExistsInAnyTable(normalizedEmail)) {
            logger.info("SUPER_ADMIN seeding skipped because the configured email already exists.");
            return;
        }

        if (normalizedPhone != null && phoneExistsInAnyTable(normalizedPhone)) {
            logger.error(
                    "SUPER_ADMIN account was not seeded because the configured phone number is already registered."
            );
            return;
        }

        SuperAdmin superAdmin = SuperAdmin.builder()
                .firstName(resolvedFirst)
                .lastName(resolvedLast)
                .email(normalizedEmail)
                .phoneNumber(normalizedPhone)
                .password(passwordEncoder.encode(superAdminPassword))
                .build();

        try {
            superAdminRepository.save(superAdmin);
            logger.info("{} account created successfully.", Role.SUPER_ADMIN.name());
        } catch (DataIntegrityViolationException ex) {
            logger.info("SUPER_ADMIN seeding skipped due to an existing conflicting account record.");
        }
    }

    private void seedAdmin() {
        if (adminEmail == null || adminEmail.isBlank()
                || adminPassword == null || adminPassword.isBlank()) {
            logger.warn(
                    "ADMIN account was not seeded. Configure APP_ADMIN_EMAIL "
                    + "and APP_ADMIN_PASSWORD to create the initial administrator."
            );
            return;
        }

        String normalizedEmail = adminEmail.trim().toLowerCase(Locale.ROOT);
        if (normalizedEmail.length() > 254
                || !BASIC_EMAIL_PATTERN.matcher(normalizedEmail).matches()) {
            logger.error(
                    "ADMIN account was not seeded: APP_ADMIN_EMAIL is not a valid email address."
            );
            return;
        }

        String resolvedFirst = (adminFirstName == null || adminFirstName.isBlank())
                ? "Placement"
                : adminFirstName.trim();
        String resolvedLast = (adminLastName == null || adminLastName.isBlank())
                ? "Officer"
                : adminLastName.trim();

        if (resolvedFirst.length() > 75 || resolvedLast.length() > 75) {
            logger.error("ADMIN account was not seeded: name exceeds column length.");
            return;
        }

        String normalizedPhone = (adminPhone == null || adminPhone.isBlank())
                ? null
                : adminPhone.trim();

        try {
            EmailSecurityValidator.validatePassword(adminPassword);
            if (normalizedPhone != null) {
                EmailSecurityValidator.validatePhone(normalizedPhone);
            }
        } catch (AuthException ex) {
            logger.error("ADMIN account was not seeded: {}", ex.getMessage());
            return;
        }

        if (emailExistsInAnyTable(normalizedEmail)) {
            logger.info("ADMIN seeding skipped because the configured email already exists.");
            return;
        }

        if (normalizedPhone != null && phoneExistsInAnyTable(normalizedPhone)) {
            logger.error(
                    "ADMIN account was not seeded because the configured phone number is already registered."
            );
            return;
        }

        Admin admin = Admin.builder()
                .firstName(resolvedFirst)
                .lastName(resolvedLast)
                .email(normalizedEmail)
                .phoneNumber(normalizedPhone)
                .password(passwordEncoder.encode(adminPassword))
                .blocked(false)
                .build();

        try {
            adminRepository.save(admin);
            logger.info("{} account created successfully.", Role.ADMIN.name());
        } catch (DataIntegrityViolationException ex) {
            logger.info("ADMIN seeding skipped due to an existing conflicting account record.");
        }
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
}