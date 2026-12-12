package com.jitendra.campusconnect.service;

import com.jitendra.campusconnect.dto.JobApplicationResponse;
import com.jitendra.campusconnect.entity.JobApplication;
import com.jitendra.campusconnect.entity.JobDrive;
import com.jitendra.campusconnect.entity.Student;
import com.jitendra.campusconnect.repository.JobApplicationRepository;
import com.jitendra.campusconnect.repository.JobDriveRepository;
import com.jitendra.campusconnect.repository.RecruiterStudentActionRepository;
import com.jitendra.campusconnect.repository.StudentRepository;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.NoSuchElementException;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class JobApplicationService {

    private static final Set<String> VALID_STATUSES = Set.of(
            "APPLIED",
            "SHORTLISTED",
            "INTERVIEW",
            "SELECTED",
            "REJECTED"
    );

    private static final int MAX_REMARKS_LENGTH = 1000;

    private final JobApplicationRepository applicationRepository;
    private final JobDriveRepository driveRepository;
    private final StudentRepository studentRepository;
    private final RecruiterStudentActionRepository recruiterActionRepository;

    // ---------------------------------------------------------
    // APPLY TO JOB DRIVE
    // ---------------------------------------------------------

    @Transactional
    public JobApplicationResponse applyToDrive(
            Long driveId,
            String studentEmail) {

        if (driveId == null) {
            throw new AuthException("Placement drive ID is required.");
        }

        Student student = resolveStudentByEmail(studentEmail);

        if (student.isBlocked()) {
            throw new AccessDeniedException(
                    "Your account is currently restricted."
            );
        }

        JobDrive drive = driveRepository.findWithRecruiterById(driveId)
                .orElseThrow(() ->
                        new NoSuchElementException("Placement drive not found.")
                );

        if (!drive.isApproved()) {
            throw new AuthException(
                    "This placement drive is not yet approved."
            );
        }

        if (drive.getApplicationDeadline() != null
                && drive.getApplicationDeadline().isBefore(LocalDate.now())) {

            throw new AuthException(
                    "The application deadline for this drive has passed."
            );
        }

        if (drive.getRecruiter() != null
                && drive.getRecruiter().getId() != null
                && recruiterActionRepository.existsByRecruiterIdAndStudentIdAndBlockedTrue(
                        drive.getRecruiter().getId(),
                        student.getId()
                )) {

            throw new AccessDeniedException(
                    "You are restricted from applying to drives posted by "
                            + drive.getCompanyName() + "."
            );
        }

        if (applicationRepository.existsByStudentIdAndDriveId(
                student.getId(),
                drive.getId()
        )) {
            throw new IllegalStateException(
                    "You have already applied to this drive."
            );
        }

        Double minimumCgpa = drive.getMinCgpa();

        if (minimumCgpa != null
                && Double.isFinite(minimumCgpa)
                && minimumCgpa > 0.0) {

            Double studentCgpa = student.getCgpa();

            if (studentCgpa == null
                    || !Double.isFinite(studentCgpa)
                    || studentCgpa < minimumCgpa) {

                throw new AuthException(
                        String.format(
                                Locale.ROOT,
                                "Minimum CGPA required is %.2f.",
                                minimumCgpa
                        )
                );
            }
        }

        if (drive.getEligibleBranches() != null
                && !drive.getEligibleBranches().isBlank()) {

            String studentBranch = student.getBranch() != null
                    ? student.getBranch().trim().toUpperCase(Locale.ROOT)
                    : "";

            boolean branchAllowed = Arrays.stream(
                            drive.getEligibleBranches().split(",")
                    )
                    .map(branch -> branch.trim().toUpperCase(Locale.ROOT))
                    .filter(branch -> !branch.isBlank())
                    .anyMatch(branch -> branch.equals("ALL")
                            || branch.equals("ALL BRANCHES")
                            || branch.equals("ANY")
                            || branch.equals(studentBranch));

            if (!branchAllowed) {
                throw new AuthException(
                        "Your branch (" + studentBranch
                                + ") is not eligible for this drive."
                );
            }
        }

        JobApplication application = JobApplication.builder()
                .student(student)
                .drive(drive)
                .status("APPLIED")
                .build();

        try {
            JobApplication saved = applicationRepository.saveAndFlush(application);
            return mapToResponse(saved);
        } catch (DataIntegrityViolationException exception) {
            throw new IllegalStateException(
                    "You have already applied to this drive.",
                    exception
            );
        }
    }

    // ---------------------------------------------------------
    // GET STUDENT APPLICATIONS
    // ---------------------------------------------------------

    public List<JobApplicationResponse> getMyApplications(String studentEmail) {
        Student student = resolveStudentByEmail(studentEmail);

        return applicationRepository
                .findByStudentIdOrderByAppliedAtDesc(student.getId())
                .stream()
                .map(this::mapToResponse)
                .toList();
    }

    // ---------------------------------------------------------
    // GET APPLICATIONS FOR A DRIVE
    // ---------------------------------------------------------

    public List<JobApplicationResponse> getApplicationsForDrive(
            Long driveId,
            String requesterEmail,
            boolean isAdmin) {

        if (driveId == null) {
            throw new AuthException("Placement drive ID is required.");
        }

        JobDrive drive = driveRepository.findWithRecruiterById(driveId)
                .orElseThrow(() ->
                        new NoSuchElementException("Placement drive not found.")
                );

        if (!isAdmin) {
            verifyRecruiterOwnership(drive, requesterEmail);
        }

        return applicationRepository
                .findByDriveIdOrderByAppliedAtDesc(driveId)
                .stream()
                .map(this::mapToResponse)
                .toList();
    }

    // ---------------------------------------------------------
    // UPDATE APPLICATION STATUS
    // ---------------------------------------------------------

    @Transactional
    public JobApplicationResponse updateApplicationStatus(
            Long applicationId,
            String status,
            String remarks,
            String requesterEmail,
            boolean isAdmin) {

        if (applicationId == null) {
            throw new AuthException("Application ID is required.");
        }

        if (status == null || status.isBlank()) {
            throw new AuthException("Application status is required.");
        }

        String normalized = status.trim().toUpperCase(Locale.ROOT);

        if (!VALID_STATUSES.contains(normalized)) {
            throw new AuthException(
                    "Invalid status. Allowed statuses: " + VALID_STATUSES
            );
        }

        JobApplication application = applicationRepository.findWithDetailsById(applicationId)
                .orElseThrow(() ->
                        new NoSuchElementException("Application not found.")
                );

        if (!isAdmin) {
            verifyRecruiterOwnership(
                    application.getDrive(),
                    requesterEmail
            );
        }

        if (remarks != null) {
            validateRemarks(remarks);
        }

        application.setStatus(normalized);

        if (remarks != null) {
            application.setRecruiterRemarks(remarks.trim());
        }

        return mapToResponse(applicationRepository.save(application));
    }

    // ---------------------------------------------------------
    // UPDATE RECRUITER REMARKS
    // ---------------------------------------------------------

    @Transactional
    public JobApplicationResponse updateApplicationRemarks(
            Long applicationId,
            String remarks,
            String requesterEmail,
            boolean isAdmin) {

        if (applicationId == null) {
            throw new AuthException("Application ID is required.");
        }

        JobApplication application = applicationRepository.findWithDetailsById(applicationId)
                .orElseThrow(() ->
                        new NoSuchElementException("Application not found.")
                );

        if (!isAdmin) {
            verifyRecruiterOwnership(
                    application.getDrive(),
                    requesterEmail
            );
        }

        String safeRemarks = remarks != null ? remarks.trim() : "";

        validateRemarks(safeRemarks);

        application.setRecruiterRemarks(safeRemarks);

        return mapToResponse(applicationRepository.save(application));
    }

    // ---------------------------------------------------------
    // STUDENT & RECRUITER VALIDATION HELPERS
    // ---------------------------------------------------------

    private Student resolveStudentByEmail(String studentEmail) {
        if (studentEmail == null || studentEmail.isBlank()) {
            throw new AccessDeniedException("Authentication required.");
        }

        String normalizedEmail = studentEmail.trim().toLowerCase(Locale.ROOT);

        return studentRepository.findByEmailIgnoreCase(normalizedEmail)
                .orElseThrow(() ->
                        new NoSuchElementException("Student not found.")
                );
    }

    private void verifyRecruiterOwnership(
            JobDrive drive,
            String requesterEmail) {

        if (drive == null
                || drive.getRecruiter() == null
                || drive.getRecruiter().getEmail() == null
                || requesterEmail == null
                || !drive.getRecruiter().getEmail()
                        .equalsIgnoreCase(requesterEmail.trim())) {

            throw new AccessDeniedException(
                    "You do not own this placement drive."
            );
        }
    }

    // ---------------------------------------------------------
    // REMARKS VALIDATION
    // ---------------------------------------------------------

    private void validateRemarks(String remarks) {
        if (remarks != null && remarks.trim().length() > MAX_REMARKS_LENGTH) {
            throw new AuthException(
                    "Recruiter remarks must not exceed 1000 characters."
            );
        }
    }

    // ---------------------------------------------------------
    // DTO MAPPING
    // ---------------------------------------------------------

    private JobApplicationResponse mapToResponse(JobApplication app) {
        JobDrive drive = app.getDrive();
        Student student = app.getStudent();

        return JobApplicationResponse.builder()
                .id(app.getId())
                .driveId(drive != null ? drive.getId() : null)
                .companyName(drive != null ? drive.getCompanyName() : null)
                .jobRole(drive != null ? drive.getJobRole() : null)
                .ctcPackage(drive != null ? drive.getCtcPackage() : null)
                .studentId(student != null ? student.getId() : null)
                .studentName(student != null ? student.getFullName() : null)
                .studentEmail(student != null ? student.getEmail() : null)
                .rollNumber(student != null ? student.getRollNumber() : null)
                .branch(student != null ? student.getBranch() : null)
                .cgpa(student != null ? student.getCgpa() : null)
                .skills(student != null ? student.getSkills() : null)
                .resumeUrl(student != null ? student.getResumeUrl() : null)
                .status(app.getStatus())
                .recruiterRemarks(app.getRecruiterRemarks())
                .appliedAt(app.getAppliedAt())
                .build();
    }
}