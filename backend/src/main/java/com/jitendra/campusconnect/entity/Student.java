package com.jitendra.campusconnect.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import jakarta.persistence.Transient;
import java.time.LocalDateTime;
import java.util.Locale;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(
    name = "students",
    indexes = {
        @Index(name = "idx_students_profile_change_status", columnList = "profile_change_status"),
        @Index(name = "idx_students_branch", columnList = "branch")
    }
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Student {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 75)
    private String firstName;

    @Column(nullable = false, length = 75)
    private String lastName;

    @Column(nullable = false, unique = true, length = 254)
    private String email;

    @Column(unique = true, length = 20)
    private String phoneNumber;

    @Column(nullable = false, length = 255)
    private String password;

    @Column(nullable = false, unique = true, length = 50)
    private String rollNumber;

    @Column(nullable = false, length = 100)
    private String branch;

    @Column(nullable = false)
    private Double cgpa;

    @Column(columnDefinition = "TEXT")
    private String skills;

    @Column(length = 2048)
    private String resumeUrl;

    @Builder.Default
    @Column(nullable = false)
    private boolean blocked = false;

    @Column(columnDefinition = "TEXT")
    private String remarks;

    @Column(length = 254)
    private String requestedEmail;

    @Column(length = 20)
    private String requestedPhoneNumber;

    @Column(columnDefinition = "TEXT")
    private String profileChangeReason;

    @Builder.Default
    @Column(nullable = false, length = 30)
    private String profileChangeStatus = "NONE";

    @Column(length = 255)
    private String resetOtp;

    private LocalDateTime resetOtpExpiry;

    @Builder.Default
    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    @Transient
    public String getFullName() {
        String f = firstName == null ? "" : firstName.trim();
        String l = lastName == null ? "" : lastName.trim();
        return (f + " " + l).trim();
    }

    @PrePersist
    protected void onCreate() {
        if (this.createdAt == null) {
            this.createdAt = LocalDateTime.now();
        }
        if (this.cgpa == null) {
            this.cgpa = 0.0;
        }
        normalizeFields();
    }

    @PreUpdate
    protected void onUpdate() {
        normalizeFields();
    }

    private void normalizeFields() {
        if (this.firstName != null) {
            this.firstName = this.firstName.trim();
        }
        if (this.lastName != null) {
            this.lastName = this.lastName.trim();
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
        if (this.profileChangeStatus == null || this.profileChangeStatus.isBlank()) {
            this.profileChangeStatus = "NONE";
        } else {
            this.profileChangeStatus = this.profileChangeStatus.trim().toUpperCase(Locale.ROOT);
        }
    }
}