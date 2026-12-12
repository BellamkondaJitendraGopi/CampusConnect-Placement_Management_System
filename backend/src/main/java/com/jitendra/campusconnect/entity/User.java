package com.jitendra.campusconnect.entity;

import java.time.LocalDateTime;
import java.util.Locale;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(
    name = "users",
    indexes = {
        @Index(name = "idx_users_role", columnList = "role"),
        @Index(name = "idx_users_profile_change_status", columnList = "profile_change_status")
    }
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 150)
    private String fullName;

    @Column(nullable = false, unique = true, length = 254)
    private String email;

    @Column(unique = true, length = 20)
    private String phoneNumber;

    @Column(nullable = false, length = 255)
    private String password;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private Role role;

    // Student-specific fields

    @Column(length = 50)
    private String rollNumber;

    @Column(length = 100)
    private String branch;

    private Double cgpa;

    @Column(length = 2000)
    private String skills;

    @Column(length = 2048)
    private String resumeUrl;

    // Recruiter-specific field

    @Column(length = 150)
    private String companyName;

    // Governance and moderation fields

    @Builder.Default
    @Column(nullable = false)
    private boolean blocked = false;

    @Column(length = 1000)
    private String remarks;

    // Student contact change request fields

    @Column(length = 254)
    private String requestedEmail;

    @Column(length = 20)
    private String requestedPhoneNumber;

    @Column(length = 1000)
    private String profileChangeReason;

    @Builder.Default
    @Column(length = 30)
    private String profileChangeStatus = "NONE";

    // Password reset fields

    @Column(length = 255)
    private String resetOtp;

    private LocalDateTime resetOtpExpiry;

    // Account creation timestamp

    @Builder.Default
    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    @PrePersist
    protected void onCreate() {

        if (this.createdAt == null) {
            this.createdAt = LocalDateTime.now();
        }

        normalizeFields();
    }

    @PreUpdate
    protected void onUpdate() {
        normalizeFields();
    }

    private void normalizeFields() {

        if (this.fullName != null) {
            this.fullName = this.fullName.trim();
        }

        if (this.email != null) {
            this.email = this.email.trim().toLowerCase(Locale.ROOT);
        }

        if (this.phoneNumber != null) {
            this.phoneNumber = this.phoneNumber.trim();
        }

        if (this.rollNumber != null) {
            this.rollNumber = this.rollNumber.trim().toUpperCase(Locale.ROOT);
        }

        if (this.branch != null) {
            this.branch = this.branch.trim().toUpperCase(Locale.ROOT);
        }

        if (this.companyName != null) {
            this.companyName = this.companyName.trim();
        }

        if (this.profileChangeStatus == null || this.profileChangeStatus.isBlank()) {
            this.profileChangeStatus = "NONE";
        } else {
            this.profileChangeStatus = this.profileChangeStatus.trim().toUpperCase(Locale.ROOT);
        }
    }
}