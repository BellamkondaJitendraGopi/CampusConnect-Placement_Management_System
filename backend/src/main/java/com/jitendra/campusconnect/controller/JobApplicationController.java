package com.jitendra.campusconnect.controller;

import com.jitendra.campusconnect.dto.JobApplicationResponse;
import com.jitendra.campusconnect.service.JobApplicationService;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/applications")
@RequiredArgsConstructor
public class JobApplicationController {

    private final JobApplicationService applicationService;

    @PostMapping("/apply/{driveId}")
    @PreAuthorize("hasRole('STUDENT')")
    public ResponseEntity<JobApplicationResponse> apply(
            @PathVariable Long driveId,
            Authentication auth
    ) {
        validatePositiveId(driveId, "Drive ID");
        String userEmail = requireAuthenticatedUser(auth);

        JobApplicationResponse response =
                applicationService.applyToDrive(
                        driveId,
                        userEmail
                );

        return ResponseEntity.ok(response);
    }

    @GetMapping("/my")
    @PreAuthorize("hasRole('STUDENT')")
    public ResponseEntity<List<JobApplicationResponse>> getMyApplications(
            Authentication auth
    ) {
        String userEmail = requireAuthenticatedUser(auth);

        return ResponseEntity.ok(
                applicationService.getMyApplications(userEmail)
        );
    }

    @GetMapping("/drive/{driveId}")
    @PreAuthorize("hasAnyRole('RECRUITER', 'ADMIN')")
    public ResponseEntity<List<JobApplicationResponse>> getApplicationsForDrive(
            @PathVariable Long driveId,
            Authentication auth
    ) {
        validatePositiveId(driveId, "Drive ID");
        String userEmail = requireAuthenticatedUser(auth);
        boolean isAdmin = isAdmin(auth);

        return ResponseEntity.ok(
                applicationService.getApplicationsForDrive(
                        driveId,
                        userEmail,
                        isAdmin
                )
        );
    }

    @PatchMapping("/{id}/status")
    @PreAuthorize("hasAnyRole('RECRUITER', 'ADMIN')")
    public ResponseEntity<JobApplicationResponse> updateStatus(
            @PathVariable Long id,
            @RequestBody(required = false) Map<String, Object> body,
            Authentication auth
    ) {
        validatePositiveId(id, "Application ID");
        String userEmail = requireAuthenticatedUser(auth);

        if (body == null) {
            throw new IllegalArgumentException("Request body is required.");
        }

        String rawStatus = asOptionalString(body.get("status"));

        if (rawStatus == null || rawStatus.isBlank()) {
            throw new IllegalArgumentException("Application status is required.");
        }

        String status = rawStatus.trim().toUpperCase(Locale.ROOT);
        String rawRemarks = asOptionalString(body.get("remarks"));
        String remarks = (rawRemarks == null) ? "" : rawRemarks.trim();

        boolean isAdmin = isAdmin(auth);

        JobApplicationResponse response =
                applicationService.updateApplicationStatus(
                        id,
                        status,
                        remarks,
                        userEmail,
                        isAdmin
                );

        return ResponseEntity.ok(response);
    }

    @PatchMapping("/{id}/remarks")
    @PreAuthorize("hasAnyRole('RECRUITER', 'ADMIN')")
    public ResponseEntity<JobApplicationResponse> updateRemarks(
            @PathVariable Long id,
            @RequestBody(required = false) Map<String, Object> body,
            Authentication auth
    ) {
        validatePositiveId(id, "Application ID");
        String userEmail = requireAuthenticatedUser(auth);

        if (body == null) {
            throw new IllegalArgumentException("Request body is required.");
        }

        if (!body.containsKey("remarks")) {
            throw new IllegalArgumentException("Remarks field is required.");
        }

        String rawRemarks = asOptionalString(body.get("remarks"));
        String remarks = (rawRemarks == null) ? "" : rawRemarks.trim();

        boolean isAdmin = isAdmin(auth);

        JobApplicationResponse response =
                applicationService.updateApplicationRemarks(
                        id,
                        remarks,
                        userEmail,
                        isAdmin
                );

        return ResponseEntity.ok(response);
    }

    private String asOptionalString(Object value) {
        if (value == null) {
            return null;
        }
        if (value instanceof String str) {
            return str;
        }
        throw new IllegalArgumentException("Expected string value in request body.");
    }

    private void validatePositiveId(Long id, String fieldName) {
        if (id == null || id <= 0) {
            throw new IllegalArgumentException(fieldName + " must be a positive number.");
        }
    }

    private String requireAuthenticatedUser(Authentication auth) {
        if (auth == null || !auth.isAuthenticated() || auth.getName() == null || auth.getName().isBlank()) {
            throw new AccessDeniedException("Authentication is required.");
        }
        return auth.getName().trim();
    }

    private boolean isAdmin(Authentication auth) {
        if (auth == null || auth.getAuthorities() == null) {
            return false;
        }

        return auth.getAuthorities()
                .stream()
                .anyMatch(authority ->
                        "ROLE_ADMIN".equals(authority.getAuthority())
                );
    }
}