package com.jitendra.campusconnect.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class JobApplicationResponse {

    private Long id;
    private Long driveId;
    private String companyName;
    private String jobRole;
    private String ctcPackage;
    private Long studentId;
    private String studentName;
    private String studentEmail;
    private String rollNumber;
    private String branch;
    private Double cgpa;
    private String skills;
    private String resumeUrl;
    private String status;
    private String recruiterRemarks;
    private LocalDateTime appliedAt;
}