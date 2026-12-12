package com.jitendra.campusconnect.controller;

import com.jitendra.campusconnect.dto.JobDriveResponse;
import com.jitendra.campusconnect.service.JobDriveService;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.NoSuchElementException;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.Resource;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/drives")
@RequiredArgsConstructor
public class JobDriveController {

    private final JobDriveService jobDriveService;

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasRole('RECRUITER')")
    public ResponseEntity<JobDriveResponse> createDrive(
            @RequestParam(required = false) String companyName,
            @RequestParam String jobRole,
            @RequestParam(required = false) String description,
            @RequestParam String location,
            @RequestParam(required = false) String ctcPackage,
            @RequestParam Double minCgpa,
            @RequestParam(required = false) String eligibleBranches,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate applicationDeadline,
            @RequestParam(required = false) MultipartFile jdFile,
            Authentication authentication) {
        String recruiterEmail = requireAuthenticatedUser(authentication);

        if (jobRole == null || jobRole.isBlank()) {
            throw new IllegalArgumentException("Job role is required.");
        }

        if (location == null || location.isBlank()) {
            throw new IllegalArgumentException("Job location is required.");
        }

        if (minCgpa == null || minCgpa.isNaN() || minCgpa.isInfinite()
                || minCgpa < 0.0 || minCgpa > 10.0) {
            throw new IllegalArgumentException("Minimum CGPA must be between 0.0 and 10.0.");
        }

        if (applicationDeadline == null) {
            throw new IllegalArgumentException("Application deadline is required.");
        }

        MultipartFile validJdFile = (jdFile != null && !jdFile.isEmpty()) ? jdFile : null;

        JobDriveResponse response = jobDriveService.createDrive(
                trimToNull(companyName),
                jobRole.trim(),
                trimToNull(description),
                location.trim(),
                trimToNull(ctcPackage),
                minCgpa,
                trimToNull(eligibleBranches),
                applicationDeadline,
                validJdFile,
                recruiterEmail);

        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping
    public ResponseEntity<List<JobDriveResponse>> getApprovedDrives() {
        return ResponseEntity.ok(jobDriveService.getApprovedDrives());
    }

    @GetMapping("/my")
    @PreAuthorize("hasRole('RECRUITER')")
    public ResponseEntity<List<JobDriveResponse>> getMyDrives(
            Authentication authentication) {
        String recruiterEmail = requireAuthenticatedUser(authentication);
        return ResponseEntity.ok(jobDriveService.getRecruiterDrives(recruiterEmail));
    }

    @GetMapping("/all")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<List<JobDriveResponse>> getAllDrives() {
        return ResponseEntity.ok(jobDriveService.getAllDrives());
    }

    @PatchMapping("/{id}/approve")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<JobDriveResponse> approveDrive(@PathVariable Long id) {
        validatePositiveId(id, "Drive ID");
        return ResponseEntity.ok(jobDriveService.approveDrive(id));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('RECRUITER', 'ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<?> deleteDrive(
            @PathVariable Long id,
            @RequestParam(required = false) String reason,
            Authentication authentication) {
        validatePositiveId(id, "Drive ID");
        String userEmail = requireAuthenticatedUser(authentication);
        boolean isAdmin = hasAnyRole(authentication, "ROLE_ADMIN", "ROLE_SUPER_ADMIN");

        jobDriveService.deleteDrive(
                id,
                userEmail,
                isAdmin,
                trimToNull(reason));

        String message = isAdmin
                ? "Placement drive rejected and removed."
                : "Placement drive removed.";

        return ResponseEntity.ok(Map.of("message", message));
    }

    @GetMapping("/{id}/jd")
    @PreAuthorize("hasAnyRole('STUDENT', 'RECRUITER', 'ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<Resource> downloadJd(
            @PathVariable Long id,
            Authentication authentication) {
        validatePositiveId(id, "Drive ID");
        String userEmail = requireAuthenticatedUser(authentication);

        boolean isAdmin = hasAnyRole(authentication, "ROLE_ADMIN", "ROLE_SUPER_ADMIN");
        boolean isRecruiter = hasRole(authentication, "ROLE_RECRUITER");
        boolean isStudent = hasRole(authentication, "ROLE_STUDENT");

        boolean hasAccess = false;

        if (isAdmin) {
            hasAccess = true;
        } else if (isRecruiter) {
            hasAccess = jobDriveService.canRecruiterAccessDrive(id, userEmail);
        } else if (isStudent) {
            hasAccess = jobDriveService.canStudentAccessDrive(id);
        }

        if (!hasAccess) {
            throw new AccessDeniedException(
                    "You do not have permission to download this job description.");
        }

        Resource resource = jobDriveService.loadJdFile(id);

        if (resource == null || !resource.exists()) {
            throw new NoSuchElementException("Job description file not found.");
        }

        String fileName = sanitizeFileName(jobDriveService.getJdFileName(id));
        MediaType contentType = resolveMediaType(fileName);

        ContentDisposition disposition = ContentDisposition
                .inline()
                .filename(fileName, StandardCharsets.UTF_8)
                .build();

        return ResponseEntity.ok()
                .contentType(contentType)
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition.toString())
                .header("X-Content-Type-Options", "nosniff")
                .header(HttpHeaders.CACHE_CONTROL, "private, no-store")
                .body(resource);
    }

    private void validatePositiveId(Long id, String fieldName) {
        if (id == null || id <= 0) {
            throw new IllegalArgumentException(fieldName + " must be a positive number.");
        }
    }

    private String requireAuthenticatedUser(Authentication authentication) {
        if (authentication == null
                || !authentication.isAuthenticated()
                || authentication.getName() == null
                || authentication.getName().isBlank()) {
            throw new AccessDeniedException("Authentication is required.");
        }
        return authentication.getName().trim();
    }

    private boolean hasRole(Authentication authentication, String role) {
        if (authentication == null || authentication.getAuthorities() == null) {
            return false;
        }

        return authentication.getAuthorities()
                .stream()
                .anyMatch(authority -> role.equals(authority.getAuthority()));
    }

    private boolean hasAnyRole(Authentication authentication, String... roles) {
        if (authentication == null || authentication.getAuthorities() == null || roles == null) {
            return false;
        }

        return authentication.getAuthorities()
                .stream()
                .anyMatch(authority -> {
                    for (String role : roles) {
                        if (role.equals(authority.getAuthority())) {
                            return true;
                        }
                    }
                    return false;
                });
    }

    private String trimToNull(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return value.trim();
    }

    private String sanitizeFileName(String rawFileName) {
        if (rawFileName == null || rawFileName.isBlank()) {
            return "Job_Description.pdf";
        }
        String clean = rawFileName
                .replaceAll("[\\r\\n\\t]", "_")
                .replace('\\', '/');
        int lastSlash = clean.lastIndexOf('/');
        if (lastSlash >= 0) {
            clean = clean.substring(lastSlash + 1);
        }
        clean = clean.trim();
        return clean.isEmpty() ? "Job_Description.pdf" : clean;
    }

    private MediaType resolveMediaType(String fileName) {
        String lower = fileName.toLowerCase(Locale.ROOT);
        if (lower.endsWith(".pdf")) {
            return MediaType.APPLICATION_PDF;
        }
        if (lower.endsWith(".doc")) {
            return MediaType.valueOf("application/msword");
        }
        if (lower.endsWith(".docx")) {
            return MediaType.valueOf(
                    "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
        }
        return MediaType.APPLICATION_OCTET_STREAM;
    }
}