package com.jitendra.campusconnect.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Locale;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(
    name = "job_drives",
    indexes = {
        @Index(name = "idx_job_drives_recruiter_id", columnList = "recruiter_id"),
        @Index(name = "idx_job_drives_approved", columnList = "approved")
    }
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class JobDrive {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 150)
    private String companyName;

    @Column(nullable = false, length = 100)
    private String jobRole;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(nullable = false, length = 200)
    private String location;

    @Column(length = 100)
    private String ctcPackage;

    @Column(nullable = false)
    private Double minCgpa;

    @Column(length = 500)
    private String eligibleBranches;

    private LocalDate applicationDeadline;

    @Builder.Default
    @Column(nullable = false)
    private boolean approved = false;

    @Column(length = 255)
    private String jdFileName;

    @Column(length = 1000)
    private String jdFilePath;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "recruiter_id", nullable = false)
    private Recruiter recruiter;

    @Column(updatable = false, nullable = false)
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        if (createdAt == null) {
            createdAt = LocalDateTime.now();
        }
        if (minCgpa == null) {
            minCgpa = 0.0;
        }
        normalizeFields();
    }

    @PreUpdate
    protected void onUpdate() {
        normalizeFields();
    }

    private void normalizeFields() {
        if (companyName != null) {
            companyName = companyName.trim();
        }
        if (jobRole != null) {
            jobRole = jobRole.trim();
        }
        if (location != null) {
            location = location.trim();
        }
        if (ctcPackage != null) {
            ctcPackage = ctcPackage.trim();
        }
        if (eligibleBranches != null) {
            eligibleBranches = eligibleBranches.trim().toUpperCase(Locale.ROOT);
        }
    }
}