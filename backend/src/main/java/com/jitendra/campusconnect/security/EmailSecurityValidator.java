package com.jitendra.campusconnect.security;

import com.jitendra.campusconnect.entity.Role;
import com.jitendra.campusconnect.service.AuthException;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;

public final class EmailSecurityValidator {

    private EmailSecurityValidator() {}

    private static final Set<String> TRUSTED_DOMAINS = Set.of(
            "gmail.com", "googlemail.com",
            "yahoo.com", "yahoo.co.in", "yahoo.in",
            "outlook.com", "hotmail.com", "live.com", "msn.com",
            "icloud.com", "me.com",
            "proton.me", "protonmail.com",
            "zoho.com", "zohomail.in"
    );

    private static final Set<String> DISPOSABLE_DOMAINS = Set.of(
            "mailinator.com", "guerrillamail.com", "guerrillamail.net",
            "tempmail.com", "temp-mail.org", "10minutemail.com",
            "yopmail.com", "yopmail.fr", "trashmail.com",
            "sharklasers.com", "getnada.com", "dispostable.com",
            "fakeinbox.com", "maildrop.cc", "throwawaymail.com"
    );

    private static final Pattern EMAIL_PATTERN = Pattern.compile(
            "^[A-Z0-9.!#$%&'*+/=?^_`{|}~-]{1,64}@"
            + "[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?"
            + "(?:\\.[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?)*"
            + "\\.[A-Z]{2,63}$",
            Pattern.CASE_INSENSITIVE
    );

    private static final Pattern PHONE_PATTERN =
            Pattern.compile("^[6-9]\\d{9}$");

    private static final Pattern STRONG_PASSWORD_PATTERN =
            Pattern.compile(
                    "^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)"
                    + "(?=.*[^A-Za-z0-9\\s]).{12,}$"
            );

    public static void validateEmail(String email) {
        validateEmail(email, Role.STUDENT);
    }

    public static void validateEmail(String email, Role role) {
        if (email == null || email.isBlank()) {
            throw new AuthException("Email address is required.");
        }

        String normalized = email.trim().toLowerCase(Locale.ROOT);

        if (normalized.length() > 254
                || !EMAIL_PATTERN.matcher(normalized).matches()) {
            throw new AuthException("Please enter a valid email address.");
        }

        String[] parts = normalized.split("@", -1);

        if (parts.length != 2
                || parts[0].startsWith(".")
                || parts[0].endsWith(".")
                || parts[0].contains("..")) {
            throw new AuthException("Please enter a valid email address.");
        }

        String domain = parts[1];

        if (isDisposableDomain(domain)) {
            throw new AuthException(
                    "Disposable or temporary email addresses are not permitted."
            );
        }

        if (role == Role.RECRUITER || role == Role.ADMIN || role == Role.SUPER_ADMIN) {
            return;
        }

        boolean isTrustedProvider = TRUSTED_DOMAINS.contains(domain);

        boolean isOfficialInstitution =
                domain.endsWith(".edu")
                || domain.endsWith(".edu.in")
                || domain.endsWith(".ac.in")
                || domain.endsWith(".org")
                || domain.endsWith(".gov")
                || domain.endsWith(".gov.in");

        if (!isTrustedProvider && !isOfficialInstitution) {
            throw new AuthException(
                    "Only Gmail, Yahoo, Outlook, iCloud, Proton, Zoho, "
                    + "or official .edu/.ac.in/.org/.gov emails are permitted."
            );
        }
    }

    public static void validatePhone(String phoneNumber) {
        if (phoneNumber == null
                || !PHONE_PATTERN.matcher(phoneNumber.trim()).matches()) {
            throw new AuthException(
                    "Enter a valid 10-digit Indian mobile number starting with 6-9."
            );
        }
    }

    public static void validatePassword(String password) {
        if (password == null
                || password.chars().anyMatch(Character::isISOControl)
                || !STRONG_PASSWORD_PATTERN.matcher(password).matches()) {
            throw new AuthException(
                    "Password must be at least 12 characters and contain "
                    + "uppercase, lowercase, number, and special symbol."
            );
        }

        int passwordBytes = password.getBytes(StandardCharsets.UTF_8).length;

        if (passwordBytes > 72) {
            throw new AuthException("Password must not exceed 72 UTF-8 bytes.");
        }
    }

    private static boolean isDisposableDomain(String domain) {
        if (DISPOSABLE_DOMAINS.contains(domain)) {
            return true;
        }
        for (String blocked : DISPOSABLE_DOMAINS) {
            if (domain.endsWith("." + blocked)) {
                return true;
            }
        }
        return false;
    }
}