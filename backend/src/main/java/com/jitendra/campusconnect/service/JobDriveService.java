package com.jitendra.campusconnect.service;

import com.jitendra.campusconnect.dto.JobDriveResponse;
import com.jitendra.campusconnect.entity.Admin;
import com.jitendra.campusconnect.entity.JobDrive;
import com.jitendra.campusconnect.entity.Recruiter;
import com.jitendra.campusconnect.entity.Student;
import com.jitendra.campusconnect.repository.AdminRepository;
import com.jitendra.campusconnect.repository.JobApplicationRepository;
import com.jitendra.campusconnect.repository.JobDriveRepository;
import com.jitendra.campusconnect.repository.RecruiterRepository;
import com.jitendra.campusconnect.repository.StudentRepository;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.LinkOption;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.NoSuchElementException;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class JobDriveService {

    private static final Logger logger =
            LoggerFactory.getLogger(JobDriveService.class);

    private static final Path JD_STORAGE_DIR =
            Paths.get("uploads", "jds").toAbsolutePath().normalize();

    private static final long MAX_JD_FILE_SIZE = 10 * 1024 * 1024;
    private static final int MAX_REJECTION_REASON_LENGTH = 1000;

    private static final byte[] PDF_MAGIC = {
            0x25, 0x50, 0x44, 0x46, 0x2D
    };

    private static final byte[] DOC_MAGIC = {
            (byte) 0xD0, (byte) 0xCF, 0x11, (byte) 0xE0,
            (byte) 0xA1, (byte) 0xB1, 0x1A, (byte) 0xE1
    };

    private static final byte[] ZIP_MAGIC = {
            0x50, 0x4B, 0x03, 0x04
    };

    private final JobDriveRepository jobDriveRepository;
    private final JobApplicationRepository jobApplicationRepository;
    private final AdminRepository adminRepository;
    private final RecruiterRepository recruiterRepository;
    private final StudentRepository studentRepository;
    private final EmailService emailService;

    // ---------------------------------------------------------
    // CREATE JOB DRIVE
    // ---------------------------------------------------------

    @Transactional
    public JobDriveResponse createDrive(
            String companyName,
            String jobRole,
            String description,
            String location,
            String ctcPackage,
            Double minCgpa,
            String eligibleBranches,
            LocalDate applicationDeadline,
            MultipartFile jdFile,
            String recruiterEmail) {

        Recruiter recruiter = resolveRecruiterByEmail(recruiterEmail);

        if (recruiter.isBlocked()) {
            throw new AccessDeniedException(
                    "Your account is currently suspended."
            );
        }

        String resolvedCompany =
                recruiter.getCompanyName() != null
                        && !recruiter.getCompanyName().isBlank()
                        ? recruiter.getCompanyName().trim()
                        : companyName != null
                                ? companyName.trim()
                                : "";

        if (resolvedCompany.length() < 2
                || resolvedCompany.length() > 150) {
            throw new AuthException(
                    "Company name must contain between 2 and 150 characters."
            );
        }

        String formattedRole = validateAndFormatRole(jobRole);
        String formattedLocation = validateLocation(location);

        if (minCgpa == null
                || !Double.isFinite(minCgpa)
                || minCgpa < 0.0
                || minCgpa > 10.0) {

            throw new AuthException(
                    "Minimum CGPA must be between 0.0 and 10.0."
            );
        }

        if (applicationDeadline == null
                || applicationDeadline.isBefore(LocalDate.now())) {

            throw new AuthException(
                    "Application deadline must be today or a future date."
            );
        }

        String resolvedCtc =
                ctcPackage != null ? ctcPackage.trim() : "";

        if (resolvedCtc.length() > 100) {
            throw new AuthException(
                    "CTC package information must not exceed 100 characters."
            );
        }

        String resolvedBranches =
                eligibleBranches != null && !eligibleBranches.isBlank()
                        ? eligibleBranches.toUpperCase(Locale.ROOT).trim()
                        : "CSE,IT,ECE";

        if (resolvedBranches.length() > 500) {
            throw new AuthException(
                    "Eligible branches information must not exceed 500 characters."
            );
        }

        String resolvedDescription =
                description != null ? description.trim() : "";

        String savedFileName = null;
        String savedFilePath = null;

        if (jdFile != null && !jdFile.isEmpty()) {
            validateJdFile(jdFile);

            String originalName =
                    getSafeOriginalFileName(jdFile.getOriginalFilename());

            String extension = getFileExtension(originalName);

            String storedName = UUID.randomUUID() + extension;

            Path target = JD_STORAGE_DIR.resolve(storedName).normalize();

            if (!target.startsWith(JD_STORAGE_DIR)) {
                throw new AuthException("Invalid JD file path.");
            }

            try {
                Files.createDirectories(JD_STORAGE_DIR);

                try (InputStream inputStream = jdFile.getInputStream()) {
                    Files.copy(inputStream, target);
                }

                savedFileName = originalName;
                savedFilePath = target.toString();
            } catch (IOException exception) {
                deleteFileQuietly(target);

                throw new RuntimeException(
                        "Unable to save the Job Description file.",
                        exception
                );
            }
        }

        JobDrive drive = JobDrive.builder()
                .companyName(resolvedCompany)
                .jobRole(formattedRole)
                .description(resolvedDescription)
                .location(formattedLocation)
                .ctcPackage(resolvedCtc)
                .minCgpa(minCgpa)
                .eligibleBranches(resolvedBranches)
                .applicationDeadline(applicationDeadline)
                .approved(false)
                .recruiter(recruiter)
                .jdFileName(savedFileName)
                .jdFilePath(savedFilePath)
                .build();

        JobDrive saved;

        try {
            saved = jobDriveRepository.save(drive);
        } catch (RuntimeException exception) {
            if (savedFilePath != null) {
                deleteFileQuietly(Paths.get(savedFilePath));
            }
            throw exception;
        }

        List<Admin> admins = adminRepository.findAll();

        for (Admin admin : admins) {
            if (!admin.isBlocked()
                    && admin.getEmail() != null
                    && !admin.getEmail().isBlank()) {

                emailService.sendDrivePendingApprovalToAdmin(
                        admin.getEmail(),
                        admin.getFullName(),
                        recruiter.getFullName(),
                        recruiter.getEmail(),
                        saved.getCompanyName(),
                        saved.getJobRole(),
                        saved.getLocation(),
                        saved.getCtcPackage(),
                        saved.getMinCgpa(),
                        saved.getEligibleBranches(),
                        saved.getApplicationDeadline()
                );
            }
        }

        return mapToResponse(saved);
    }

    // ---------------------------------------------------------
    // JOB ROLE VALIDATION
    // ---------------------------------------------------------

    private String validateAndFormatRole(String jobRole) {
        if (jobRole == null || jobRole.isBlank()) {
            throw new AuthException("Job role is required.");
        }

        String collapsed = jobRole.trim().replaceAll("\\s+", " ");

        if (collapsed.length() < 2 || collapsed.length() > 80) {
            throw new AuthException(
                    "Job role must contain between 2 and 80 characters."
            );
        }

        for (char character : collapsed.toCharArray()) {
            if (Character.isISOControl(character)) {
                throw new AuthException(
                        "Job role contains invalid characters."
                );
            }
        }

        return toTitleCase(collapsed);
    }

    private String toTitleCase(String input) {
        String[] words = input.trim()
                .replaceAll("\\s+", " ")
                .split(" ");

        StringBuilder result = new StringBuilder();

        for (int i = 0; i < words.length; i++) {
            String word = words[i];

            if (!word.isEmpty()) {
                result.append(Character.toUpperCase(word.charAt(0)));

                if (word.length() > 1) {
                    result.append(word.substring(1).toLowerCase(Locale.ROOT));
                }
            }

            if (i < words.length - 1) {
                result.append(' ');
            }
        }

        return result.toString();
    }

    // ---------------------------------------------------------
    // LOCATION VALIDATION
    // ---------------------------------------------------------

    private String validateLocation(String location) {
        if (location == null || location.trim().length() < 2) {
            throw new AuthException(
                    "Please search and select a valid location from the dropdown."
            );
        }

        String trimmed = location.trim();

        boolean containsLetter = trimmed.chars().anyMatch(Character::isLetter);

        if (trimmed.length() > 150 || !containsLetter) {
            throw new AuthException("Please provide a valid location.");
        }

        for (char character : trimmed.toCharArray()) {
            if (Character.isISOControl(character)) {
                throw new AuthException("Location contains invalid characters.");
            }
        }

        return trimmed;
    }

    // ---------------------------------------------------------
    // JD FILE VALIDATION
    // ---------------------------------------------------------

    private void validateJdFile(MultipartFile file) {
        if (file.getSize() > MAX_JD_FILE_SIZE) {
            throw new AuthException("JD file size must not exceed 10 MB.");
        }

        String originalName =
                getSafeOriginalFileName(file.getOriginalFilename());

        String extension = getFileExtension(originalName)
                .toLowerCase(Locale.ROOT);

        if (!extension.equals(".pdf")
                && !extension.equals(".doc")
                && !extension.equals(".docx")) {

            throw new AuthException("JD file must be a PDF, DOC, or DOCX document.");
        }

        try (InputStream inputStream = file.getInputStream()) {
            byte[] header = inputStream.readNBytes(8);

            boolean validFile = switch (extension) {
                case ".pdf" -> startsWith(header, PDF_MAGIC);
                case ".doc" -> Arrays.equals(header, DOC_MAGIC);
                case ".docx" -> startsWith(header, ZIP_MAGIC);
                default -> false;
            };

            if (!validFile) {
                throw new AuthException(
                        "The uploaded file content does not match its file extension."
                );
            }
        } catch (IOException exception) {
            throw new RuntimeException(
                    "Unable to validate the uploaded JD file.",
                    exception
            );
        }
    }

    private boolean startsWith(byte[] actual, byte[] expected) {
        if (actual.length < expected.length) {
            return false;
        }

        for (int i = 0; i < expected.length; i++) {
            if (actual[i] != expected[i]) {
                return false;
            }
        }

        return true;
    }

    private String getSafeOriginalFileName(String originalName) {
        if (originalName == null || originalName.isBlank()) {
            throw new AuthException("JD filename is missing.");
        }

        String normalized = originalName.replace('\\', '/');

        int lastSlash = normalized.lastIndexOf('/');

        String fileName = normalized.substring(lastSlash + 1);

        fileName = fileName.replaceAll("[^a-zA-Z0-9._ -]", "_");

        if (fileName.isBlank()
                || fileName.length() > 150
                || fileName.startsWith(".")) {

            throw new AuthException("Invalid JD filename.");
        }

        return fileName;
    }

    private String getFileExtension(String fileName) {
        int dotIndex = fileName.lastIndexOf('.');

        if (dotIndex <= 0) {
            throw new AuthException("JD file extension is missing.");
        }

        return fileName.substring(dotIndex);
    }

    // ---------------------------------------------------------
    // JD DOWNLOAD AUTHORIZATION
    // ---------------------------------------------------------

    public boolean canRecruiterAccessDrive(
            Long driveId,
            String recruiterEmail) {

        if (driveId == null) {
            return false;
        }

        Recruiter recruiter = resolveRecruiterByEmail(recruiterEmail);

        return jobDriveRepository.canRecruiterAccessDrive(
                driveId,
                recruiter.getId()
        );
    }

    public boolean canStudentAccessDrive(Long driveId) {
        return driveId != null
                && jobDriveRepository.existsByIdAndApprovedTrue(driveId);
    }

    // ---------------------------------------------------------
    // LOAD JD FILE
    // ---------------------------------------------------------

    public Resource loadJdFile(Long driveId) {
        JobDrive drive = jobDriveRepository.findById(driveId)
                .orElseThrow(() -> new NoSuchElementException("Job drive not found."));

        if (drive.getJdFilePath() == null
                || drive.getJdFilePath().isBlank()) {

            throw new NoSuchElementException("No JD file is attached to this drive.");
        }

        try {
            Path path = Paths.get(drive.getJdFilePath())
                    .toAbsolutePath()
                    .normalize();

            if (!path.startsWith(JD_STORAGE_DIR)) {
                throw new AccessDeniedException("Invalid JD storage location.");
            }

            if (!Files.isRegularFile(path, LinkOption.NOFOLLOW_LINKS)) {
                throw new NoSuchElementException("JD file not found on server.");
            }

            Resource resource = new UrlResource(path.toUri());

            if (!resource.exists() || !resource.isReadable()) {
                throw new NoSuchElementException("JD file is not available.");
            }

            return resource;
        } catch (IOException exception) {
            throw new RuntimeException("Unable to load the JD file.", exception);
        }
    }

    public String getJdFileName(Long driveId) {
        return jobDriveRepository.findById(driveId)
                .map(JobDrive::getJdFileName)
                .filter(name -> name != null && !name.isBlank())
                .orElse("Job_Description.pdf");
    }

    // ---------------------------------------------------------
    // DRIVE RETRIEVAL
    // ---------------------------------------------------------

    public List<JobDriveResponse> getApprovedDrives() {
        return jobDriveRepository
                .findByApprovedTrueOrderByCreatedAtDesc()
                .stream()
                .map(this::mapToResponse)
                .toList();
    }

    public List<JobDriveResponse> getAllDrives() {
        return jobDriveRepository
                .findAllByOrderByCreatedAtDesc()
                .stream()
                .map(this::mapToResponse)
                .toList();
    }

    public List<JobDriveResponse> getRecruiterDrives(String recruiterEmail) {
        Recruiter recruiter = resolveRecruiterByEmail(recruiterEmail);

        return jobDriveRepository
                .findByRecruiterIdOrderByCreatedAtDesc(recruiter.getId())
                .stream()
                .map(this::mapToResponse)
                .toList();
    }

    // ---------------------------------------------------------
    // APPROVE DRIVE
    // ---------------------------------------------------------

    @Transactional
    public JobDriveResponse approveDrive(Long driveId) {
        JobDrive drive = jobDriveRepository.findWithRecruiterById(driveId)
                .orElseThrow(() -> new NoSuchElementException("Job drive not found."));

        boolean wasAlreadyApproved = drive.isApproved();

        drive.setApproved(true);

        JobDrive saved = jobDriveRepository.save(drive);

        if (!wasAlreadyApproved) {
            Recruiter recruiter = saved.getRecruiter();

            if (recruiter != null
                    && recruiter.getEmail() != null
                    && !recruiter.getEmail().isBlank()) {

                emailService.sendDriveApprovedToRecruiter(
                        recruiter.getEmail(),
                        recruiter.getFullName(),
                        saved.getCompanyName(),
                        saved.getJobRole(),
                        saved.getLocation(),
                        saved.getCtcPackage(),
                        saved.getApplicationDeadline()
                );
            }

            List<EmailService.StudentRecipient> students =
                    studentRepository.findAll()
                            .stream()
                            .filter((Student student) -> !student.isBlocked())
                            .filter(student -> student.getEmail() != null && !student.getEmail().isBlank())
                            .map(student ->
                                    new EmailService.StudentRecipient(
                                            student.getEmail(),
                                            student.getFullName()
                                    )
                            )
                            .toList();

            emailService.sendNewDriveAnnouncementToStudents(
                    students,
                    saved.getCompanyName(),
                    saved.getJobRole(),
                    saved.getLocation(),
                    saved.getCtcPackage(),
                    saved.getMinCgpa(),
                    saved.getEligibleBranches(),
                    saved.getApplicationDeadline(),
                    saved.getDescription()
            );
        }

        return mapToResponse(saved);
    }

    // ---------------------------------------------------------
    // DELETE DRIVE
    // ---------------------------------------------------------

    @Transactional
    public void deleteDrive(
            Long driveId,
            String requesterEmail,
            boolean isAdmin,
            String reason) {

        if (reason != null && reason.trim().length() > MAX_REJECTION_REASON_LENGTH) {
            throw new AuthException(
                    "Rejection reason must not exceed 1000 characters."
            );
        }

        JobDrive drive = jobDriveRepository.findWithRecruiterById(driveId)
                .orElseThrow(() -> new NoSuchElementException("Job drive not found."));

        Recruiter recruiter = drive.getRecruiter();

        if (!isAdmin) {
            if (recruiter == null
                    || recruiter.getEmail() == null
                    || requesterEmail == null
                    || !recruiter.getEmail().equalsIgnoreCase(requesterEmail.trim())) {

                throw new AccessDeniedException(
                        "You do not own this placement drive."
                );
            }
        }

        if (jobApplicationRepository.existsByDriveId(driveId)) {
            throw new AuthException(
                    "This job drive cannot be deleted because students have already applied."
            );
        }

        String companyName = drive.getCompanyName();
        String jobRole = drive.getJobRole();
        String jdFilePath = drive.getJdFilePath();

        jobDriveRepository.delete(drive);

        if (jdFilePath != null && !jdFilePath.isBlank()) {
            try {
                Path path = Paths.get(jdFilePath)
                        .toAbsolutePath()
                        .normalize();

                if (path.startsWith(JD_STORAGE_DIR)) {
                    Files.deleteIfExists(path);
                }
            } catch (IOException | RuntimeException exception) {
                logger.warn(
                        "Could not remove JD file after deleting drive {}.",
                        driveId
                );
            }
        }

        if (isAdmin
                && recruiter != null
                && recruiter.getEmail() != null
                && !recruiter.getEmail().isBlank()) {

            emailService.sendDriveRejectedToRecruiter(
                    recruiter.getEmail(),
                    recruiter.getFullName(),
                    companyName,
                    jobRole,
                    reason
            );
        }
    }

    private Recruiter resolveRecruiterByEmail(String email) {
        if (email == null || email.isBlank()) {
            throw new AccessDeniedException("Authentication required.");
        }
        String normalizedEmail = email.trim().toLowerCase(Locale.ROOT);
        return recruiterRepository.findByEmailIgnoreCase(normalizedEmail)
                .orElseThrow(() -> new NoSuchElementException("Recruiter not found."));
    }

    private void deleteFileQuietly(Path path) {
        if (path == null) {
            return;
        }

        try {
            Files.deleteIfExists(path);
        } catch (IOException exception) {
            logger.warn("Could not clean up an uploaded JD file.");
        }
    }

    // ---------------------------------------------------------
    // DTO MAPPING
    // ---------------------------------------------------------

    private JobDriveResponse mapToResponse(JobDrive drive) {
        String recruiterName = drive.getRecruiter() != null
                ? drive.getRecruiter().getFullName()
                : "Placement Team";

        return JobDriveResponse.builder()
                .id(drive.getId())
                .companyName(drive.getCompanyName())
                .jobRole(drive.getJobRole())
                .description(drive.getDescription())
                .location(drive.getLocation())
                .ctcPackage(drive.getCtcPackage())
                .minCgpa(drive.getMinCgpa())
                .eligibleBranches(drive.getEligibleBranches())
                .applicationDeadline(drive.getApplicationDeadline())
                .approved(drive.isApproved())
                .recruiterName(recruiterName)
                .jdFileName(drive.getJdFileName())
                .hasJdFile(
                        drive.getJdFilePath() != null
                                && !drive.getJdFilePath().isBlank()
                )
                .createdAt(drive.getCreatedAt())
                .build();
    }
}