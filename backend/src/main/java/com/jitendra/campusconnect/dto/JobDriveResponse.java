package com.jitendra.campusconnect.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class JobDriveResponse {

    private Long id;
    private String companyName;
    private String jobRole;
    private String description;
    private String location;
    private String ctcPackage;
    private Double minCgpa;
    private String eligibleBranches;
    private LocalDate applicationDeadline;
    private boolean approved;
    private String recruiterName;
    private String jdFileName;
    private boolean hasJdFile;
    private LocalDateTime createdAt;

    public boolean isHasJdFile() {
        return hasJdFile || (jdFileName != null && !jdFileName.isBlank());
    }
}