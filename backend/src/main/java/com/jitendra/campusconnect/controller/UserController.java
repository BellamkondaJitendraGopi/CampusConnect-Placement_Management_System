package com.jitendra.campusconnect.controller;

import com.jitendra.campusconnect.entity.Admin;
import com.jitendra.campusconnect.entity.JobDrive;
import com.jitendra.campusconnect.entity.Recruiter;
import com.jitendra.campusconnect.entity.RecruiterStudentAction;
import com.jitendra.campusconnect.entity.Role;
import com.jitendra.campusconnect.entity.Student;
import com.jitendra.campusconnect.entity.SuperAdmin;
import com.jitendra.campusconnect.repository.AdminRepository;
import com.jitendra.campusconnect.repository.JobApplicationRepository;
import com.jitendra.campusconnect.repository.JobDriveRepository;
import com.jitendra.campusconnect.repository.RecruiterRepository;
import com.jitendra.campusconnect.repository.RecruiterStudentActionRepository;
import com.jitendra.campusconnect.repository.StudentRepository;
import com.jitendra.campusconnect.repository.SuperAdminRepository;
import com.jitendra.campusconnect.security.EmailSecurityValidator;
import com.jitendra.campusconnect.service.AuthException;
import com.jitendra.campusconnect.service.AuthService;
import com.jitendra.campusconnect.service.EmailService;
import java.net.URI;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.TreeSet;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/users")
@RequiredArgsConstructor
public class UserController {

    private final SuperAdminRepository superAdminRepository;
    private final AdminRepository adminRepository;
    private final RecruiterRepository recruiterRepository;
    private final StudentRepository studentRepository;
    private final JobDriveRepository jobDriveRepository;
    private final JobApplicationRepository jobApplicationRepository;
    private final RecruiterStudentActionRepository recruiterActionRepository;
    private final PasswordEncoder passwordEncoder;
    private final EmailService emailService;

    private static final int MAX_REMARKS_LENGTH = 1000;
    private static final int MAX_MESSAGE_LENGTH = 5000;
    private static final int MAX_SUBJECT_LENGTH = 150;

    private static final List<String> KNOWN_COMPANIES = List.of(
            "Accenture", "Adobe", "Amazon", "Apple", "Atlassian", "Barclays",
            "Capgemini", "Cisco", "Cognizant", "Dell Technologies", "Deloitte",
            "Flipkart", "Freshworks", "Goldman Sachs", "Google", "HCLTech",
            "Hewlett Packard Enterprise", "IBM", "Infosys", "Intel",
            "JPMorgan Chase", "LinkedIn", "LTIMindtree", "Mastercard", "Meta",
            "Microsoft", "Morgan Stanley", "Netflix", "NVIDIA", "Oracle",
            "Paytm", "PhonePe", "Qualcomm", "Razorpay", "Salesforce",
            "SAP Labs", "ServiceNow", "Swiggy", "TCS", "Tech Mahindra",
            "Uber", "Visa", "Walmart Global Tech", "Wells Fargo", "Wipro",
            "Zoho", "Zomato"
    );

    private sealed interface AccountRecord permits SuperAdminRef, AdminRef, RecruiterRef, StudentRef {
        Long id();
        String firstName();
        String lastName();
        String fullName();
        String email();
        String phoneNumber();
        Role role();
        String rollNumber();
        String branch();
        Double cgpa();
        String companyName();
        String skills();
        String resumeUrl();
        boolean blocked();
        String remarks();
        String requestedEmail();
        String requestedPhoneNumber();
        String profileChangeReason();
        String profileChangeStatus();
        void setSkills(String skills);
    }

    private record SuperAdminRef(SuperAdmin s) implements AccountRecord {
        public Long id() { return s.getId(); }
        public String firstName() { return s.getFirstName(); }
        public String lastName() { return s.getLastName(); }
        public String fullName() { return s.getFullName(); }
        public String email() { return s.getEmail(); }
        public String phoneNumber() { return s.getPhoneNumber(); }
        public Role role() { return Role.SUPER_ADMIN; }
        public String rollNumber() { return null; }
        public String branch() { return null; }
        public Double cgpa() { return null; }
        public String companyName() { return null; }
        public String skills() { return null; }
        public String resumeUrl() { return null; }
        public boolean blocked() { return false; }
        public String remarks() { return null; }
        public String requestedEmail() { return null; }
        public String requestedPhoneNumber() { return null; }
        public String profileChangeReason() { return null; }
        public String profileChangeStatus() { return null; }
        public void setSkills(String skills) {}
    }

    private record AdminRef(Admin a) implements AccountRecord {
        public Long id() { return a.getId(); }
        public String firstName() { return a.getFirstName(); }
        public String lastName() { return a.getLastName(); }
        public String fullName() { return a.getFullName(); }
        public String email() { return a.getEmail(); }
        public String phoneNumber() { return a.getPhoneNumber(); }
        public Role role() { return Role.ADMIN; }
        public String rollNumber() { return null; }
        public String branch() { return null; }
        public Double cgpa() { return null; }
        public String companyName() { return null; }
        public String skills() { return null; }
        public String resumeUrl() { return null; }
        public boolean blocked() { return a.isBlocked(); }
        public String remarks() { return null; }
        public String requestedEmail() { return null; }
        public String requestedPhoneNumber() { return null; }
        public String profileChangeReason() { return null; }
        public String profileChangeStatus() { return null; }
        public void setSkills(String skills) {}
    }

    private record RecruiterRef(Recruiter r) implements AccountRecord {
        public Long id() { return r.getId(); }
        public String firstName() { return r.getFirstName(); }
        public String lastName() { return r.getLastName(); }
        public String fullName() { return r.getFullName(); }
        public String email() { return r.getEmail(); }
        public String phoneNumber() { return r.getPhoneNumber(); }
        public Role role() { return Role.RECRUITER; }
        public String rollNumber() { return null; }
        public String branch() { return null; }
        public Double cgpa() { return null; }
        public String companyName() { return r.getCompanyName(); }
        public String skills() { return r.getSkills(); }
        public String resumeUrl() { return null; }
        public boolean blocked() { return r.isBlocked(); }
        public String remarks() { return r.getRemarks(); }
        public String requestedEmail() { return null; }
        public String requestedPhoneNumber() { return null; }
        public String profileChangeReason() { return null; }
        public String profileChangeStatus() { return null; }
        public void setSkills(String skills) { r.setSkills(skills); }
    }

    private record StudentRef(Student st) implements AccountRecord {
        public Long id() { return st.getId(); }
        public String firstName() { return st.getFirstName(); }
        public String lastName() { return st.getLastName(); }
        public String fullName() { return st.getFullName(); }
        public String email() { return st.getEmail(); }
        public String phoneNumber() { return st.getPhoneNumber(); }
        public Role role() { return Role.STUDENT; }
        public String rollNumber() { return st.getRollNumber(); }
        public String branch() { return st.getBranch(); }
        public Double cgpa() { return st.getCgpa(); }
        public String companyName() { return null; }
        public String skills() { return st.getSkills(); }
        public String resumeUrl() { return st.getResumeUrl(); }
        public boolean blocked() { return st.isBlocked(); }
        public String remarks() { return st.getRemarks(); }
        public String requestedEmail() { return st.getRequestedEmail(); }
        public String requestedPhoneNumber() { return st.getRequestedPhoneNumber(); }
        public String profileChangeReason() { return st.getProfileChangeReason(); }
        public String profileChangeStatus() { return st.getProfileChangeStatus(); }
        public void setSkills(String skills) { st.setSkills(skills); }
    }

    @GetMapping("/companies")
    public ResponseEntity<List<String>> suggestCompanies(
            @RequestParam(defaultValue = "") String q) {

        String prefix = q.trim();

        if (prefix.isEmpty()) {
            return ResponseEntity.ok(List.of());
        }

        if (prefix.length() > 100) {
            throw new AuthException("Company search query is too long.");
        }

        String lower = prefix.toLowerCase(Locale.ROOT);
        Set<String> matches = new TreeSet<>(String.CASE_INSENSITIVE_ORDER);

        matches.addAll(recruiterRepository.findDistinctCompanyNamesByPrefix(prefix));

        for (String company : KNOWN_COMPANIES) {
            if (company.toLowerCase(Locale.ROOT).startsWith(lower)) {
                matches.add(company);
            }
        }

        return ResponseEntity.ok(matches.stream().limit(8).toList());
    }

    @GetMapping("/me")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<?> getMyProfile(Authentication auth) {
        AccountRecord account = resolveAccountByEmail(requireAuthenticatedUser(auth));
        return ResponseEntity.ok(toSafeMap(account));
    }

    @PutMapping("/me")
    @PreAuthorize("isAuthenticated()")
    @Transactional
    public ResponseEntity<?> updateMyProfile(
            @RequestBody(required = false) Map<String, Object> updates,
            Authentication auth) {

        if (updates == null || updates.isEmpty()) {
            throw new AuthException("Profile update details are required.");
        }

        AccountRecord account = resolveAccountByEmail(requireAuthenticatedUser(auth));

        if (updates.containsKey("skills")) {
            Object rawSkills = updates.get("skills");
            String skills = (rawSkills == null) ? "" : rawSkills.toString().trim();

            if (skills.length() > 4000) {
                throw new AuthException("Skills information is too long.");
            }

            account.setSkills(skills);
        }

        if (account instanceof StudentRef studentRef) {
            Student student = studentRef.st();

            if (updates.containsKey("cgpa") && updates.get("cgpa") != null) {
                String value = updates.get("cgpa").toString().trim();
                if (!value.isEmpty()) {
                    student.setCgpa(parseCgpa(value));
                }
            }

            if (updates.containsKey("resumeUrl")) {
                Object rawUrl = updates.get("resumeUrl");
                String url = (rawUrl == null) ? "" : rawUrl.toString().trim();

                if (url.length() > 2048) {
                    throw new AuthException("Resume link is too long.");
                }

                if (url.isEmpty()) {
                    student.setResumeUrl(null);
                } else {
                    validateResumeUrl(url);
                    student.setResumeUrl(url);
                }
            }

            return ResponseEntity.ok(toSafeMap(new StudentRef(studentRepository.save(student))));
        }

        if (account instanceof RecruiterRef recruiterRef) {
            Recruiter saved = recruiterRepository.save(recruiterRef.r());
            return ResponseEntity.ok(toSafeMap(new RecruiterRef(saved)));
        }

        return ResponseEntity.ok(toSafeMap(account));
    }

    @PostMapping("/me/contact-change-request")
    @PreAuthorize("hasRole('STUDENT')")
    @Transactional
    public ResponseEntity<?> requestContactChange(
            @RequestBody(required = false) Map<String, String> body,
            Authentication auth) {

        if (body == null) {
            throw new AuthException("Contact change details are required.");
        }

        Student student = resolveStudentByEmail(requireAuthenticatedUser(auth));

        String reqEmail = Objects.toString(
                body.get("requestedEmail"), ""
        ).toLowerCase(Locale.ROOT).trim();

        String reqPhone = Objects.toString(
                body.get("requestedPhoneNumber"), ""
        ).trim();

        String reason = Objects.toString(
                body.get("reason"), ""
        ).trim();

        if (reason.length() > MAX_REMARKS_LENGTH) {
            throw new AuthException("Reason cannot exceed 1000 characters.");
        }

        boolean emailChanged =
                !reqEmail.isEmpty()
                && !reqEmail.equalsIgnoreCase(student.getEmail());

        boolean phoneChanged =
                !reqPhone.isEmpty()
                && !reqPhone.equals(student.getPhoneNumber());

        if (!emailChanged && !phoneChanged) {
            throw new AuthException(
                    "Enter a new email address or mobile number different from your current one."
            );
        }

        if (emailChanged) {
            EmailSecurityValidator.validateEmail(reqEmail, Role.STUDENT);

            if (emailExistsInAnyTable(reqEmail)) {
                throw new AuthException("Requested email address is already registered.");
            }

            student.setRequestedEmail(reqEmail);
        } else {
            student.setRequestedEmail(null);
        }

        if (phoneChanged) {
            EmailSecurityValidator.validatePhone(reqPhone);

            if (phoneExistsInAnyTable(reqPhone)) {
                throw new AuthException("Requested mobile number is already registered.");
            }

            student.setRequestedPhoneNumber(reqPhone);
        } else {
            student.setRequestedPhoneNumber(null);
        }

        student.setProfileChangeReason(reason);
        student.setProfileChangeStatus("PENDING");

        return ResponseEntity.ok(toSafeMap(new StudentRef(studentRepository.save(student))));
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    @Transactional(readOnly = true)
    public ResponseEntity<?> getAllUsers(Authentication auth) {
        List<JobDrive> allDrives = jobDriveRepository.findAll();

        Map<Long, List<JobDrive>> drivesByRecruiter =
                allDrives.stream()
                        .filter(d -> d.getRecruiter() != null && d.getRecruiter().getId() != null)
                        .collect(Collectors.groupingBy(d -> d.getRecruiter().getId()));

        List result = new ArrayList<>();

        if (isSuperAdmin(auth)) {
            for (Admin admin : adminRepository.findAll()) {
                result.add(toSafeMap(new AdminRef(admin)));
            }
        }

        for (Student student : studentRepository.findAll()) {
            result.add(toSafeMap(new StudentRef(student)));
        }

        for (Recruiter recruiter : recruiterRepository.findAll()) {
            Map<String, Object> item = toSafeMap(new RecruiterRef(recruiter));

            List<JobDrive> recruiterDrives =
                    drivesByRecruiter.getOrDefault(recruiter.getId(), List.of());

            item.put("driveCount", recruiterDrives.size());

            LocalDateTime latest = recruiterDrives.stream()
                    .map(JobDrive::getCreatedAt)
                    .filter(Objects::nonNull)
                    .max(LocalDateTime::compareTo)
                    .orElse(null);

            item.put("latestDriveAt", latest);
            result.add(item);
        }

        return ResponseEntity.ok(result);
    }

    @PostMapping("/super-admin/create-admin")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    @Transactional
    public ResponseEntity<?> superAdminCreateAdmin(
            @RequestBody(required = false) Map<String, Object> body) {

        if (body == null) {
            throw new AuthException("Admin details are required.");
        }

        String[] nameParts = extractFirstAndLastName(body);

        String email = Objects.toString(
                body.get("email"), ""
        ).toLowerCase(Locale.ROOT).trim();

        String phone = Objects.toString(
                body.get("phoneNumber"), ""
        ).trim();

        String password = Objects.toString(
                body.get("password"), ""
        );

        EmailSecurityValidator.validateEmail(email, Role.ADMIN);
        EmailSecurityValidator.validatePhone(phone);
        EmailSecurityValidator.validatePassword(password);

        if (emailExistsInAnyTable(email)) {
            throw new AuthException("Email address is already registered.");
        }

        if (phoneExistsInAnyTable(phone)) {
            throw new AuthException("Mobile number is already registered.");
        }

        Admin saved = adminRepository.save(Admin.builder()
                .firstName(nameParts[0])
                .lastName(nameParts[1])
                .email(email)
                .phoneNumber(phone)
                .password(passwordEncoder.encode(password))
                .blocked(false)
                .build());

        return ResponseEntity.ok(toSafeMap(new AdminRef(saved)));
    }

    @PostMapping("/admin/create")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    @Transactional
    public ResponseEntity<?> adminCreateUser(
            @RequestBody(required = false) Map<String, Object> body) {

        if (body == null) {
            throw new AuthException("User details are required.");
        }

        String[] nameParts = extractFirstAndLastName(body);

        String email = Objects.toString(
                body.get("email"), ""
        ).toLowerCase(Locale.ROOT).trim();

        String phone = Objects.toString(
                body.get("phoneNumber"), ""
        ).trim();

        String password = Objects.toString(
                body.get("password"), ""
        );

        Role role;
        try {
            role = Role.valueOf(
                    Objects.toString(body.get("role"), "STUDENT")
                            .trim()
                            .toUpperCase(Locale.ROOT)
            );
        } catch (IllegalArgumentException ex) {
            throw new AuthException("Invalid user role.");
        }

        if (role != Role.STUDENT && role != Role.RECRUITER) {
            throw new AuthException(
                    "Only student or hiring partner accounts can be created here."
            );
        }

        EmailSecurityValidator.validateEmail(email, role);
        EmailSecurityValidator.validatePhone(phone);
        EmailSecurityValidator.validatePassword(password);

        if (emailExistsInAnyTable(email)) {
            throw new AuthException("Email address is already registered.");
        }

        if (phoneExistsInAnyTable(phone)) {
            throw new AuthException("Mobile number is already registered.");
        }

        String skills = Objects.toString(
                body.get("skills"), ""
        ).trim();

        if (skills.length() > 4000) {
            throw new AuthException("Skills information is too long.");
        }

        if (role == Role.STUDENT) {
            String roll = Objects.toString(
                    body.get("rollNumber"), ""
            ).trim().toUpperCase(Locale.ROOT);

            String branchInput = Objects.toString(
                    body.get("branch"), ""
            ).trim();
            String branch = branchInput.isEmpty()
                    ? "CSE"
                    : branchInput.toUpperCase(Locale.ROOT);

            if (roll.isEmpty()) {
                throw new AuthException("Roll number is required for a student.");
            }

            if (roll.length() > 50 || branch.length() > 100) {
                throw new AuthException("Invalid roll number or branch.");
            }

            if (studentRepository.existsByRollNumberIgnoreCase(roll)) {
                throw new AuthException("Roll number is already registered.");
            }

            String rawCgpa = Objects.toString(body.get("cgpa"), "").trim();
            double cgpa = parseCgpa(rawCgpa.isEmpty() ? "0" : rawCgpa);

            Student saved = studentRepository.save(Student.builder()
                    .firstName(nameParts[0])
                    .lastName(nameParts[1])
                    .email(email)
                    .phoneNumber(phone)
                    .password(passwordEncoder.encode(password))
                    .rollNumber(roll)
                    .branch(branch)
                    .cgpa(cgpa)
                    .skills(skills)
                    .blocked(false)
                    .profileChangeStatus("NONE")
                    .build());

            return ResponseEntity.ok(toSafeMap(new StudentRef(saved)));
        }

        String company = Objects.toString(
                body.get("companyName"), ""
        ).trim();

        if (company.isEmpty() || company.length() > 150) {
            throw new AuthException("A valid company name is required for a hiring partner.");
        }

        Recruiter saved = recruiterRepository.save(Recruiter.builder()
                .firstName(nameParts[0])
                .lastName(nameParts[1])
                .email(email)
                .phoneNumber(phone)
                .password(passwordEncoder.encode(password))
                .companyName(company)
                .skills(skills)
                .blocked(false)
                .build());

        return ResponseEntity.ok(toSafeMap(new RecruiterRef(saved)));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    @Transactional
    public ResponseEntity<?> superAdminUpdateMember(
            @PathVariable Long id,
            @RequestParam(defaultValue = "STUDENT") String role,
            @RequestBody(required = false) Map<String, Object> body,
            Authentication auth) {

        validatePositiveId(id, "User ID");

        if (body == null || body.isEmpty()) {
            throw new AuthException("Updated member details are required.");
        }

        Role targetRole = parseManagedRole(role, true);
        String[] nameParts = extractFirstAndLastName(body);

        String newPhone = Objects.toString(body.get("phoneNumber"), "").trim();
        if (!newPhone.isEmpty()) {
            EmailSecurityValidator.validatePhone(newPhone);
        }

        if (targetRole == Role.ADMIN) {
            Admin admin = getAdminById(id);
            preventSelfModification(admin.getEmail(), auth);

            if (!newPhone.isEmpty() && !newPhone.equals(admin.getPhoneNumber())) {
                if (phoneExistsInAnyTable(newPhone)) {
                    throw new AuthException("Mobile number is already registered.");
                }
                admin.setPhoneNumber(newPhone);
            }

            admin.setFirstName(nameParts[0]);
            admin.setLastName(nameParts[1]);

            return ResponseEntity.ok(toSafeMap(new AdminRef(adminRepository.save(admin))));
        }

        if (targetRole == Role.RECRUITER) {
            Recruiter recruiter = getRecruiterById(id);
            preventSelfModification(recruiter.getEmail(), auth);

            if (!newPhone.isEmpty() && !newPhone.equals(recruiter.getPhoneNumber())) {
                if (phoneExistsInAnyTable(newPhone)) {
                    throw new AuthException("Mobile number is already registered.");
                }
                recruiter.setPhoneNumber(newPhone);
            }

            recruiter.setFirstName(nameParts[0]);
            recruiter.setLastName(nameParts[1]);

            if (body.containsKey("companyName") && body.get("companyName") != null) {
                String company = body.get("companyName").toString().trim();
                if (company.isEmpty() || company.length() > 150) {
                    throw new AuthException("A valid company name is required.");
                }
                recruiter.setCompanyName(company);
            }

            if (body.containsKey("skills")) {
                String skills = Objects.toString(body.get("skills"), "").trim();
                if (skills.length() > 4000) {
                    throw new AuthException("Skills information is too long.");
                }
                recruiter.setSkills(skills);
            }

            if (body.containsKey("remarks")) {
                String remarks = Objects.toString(body.get("remarks"), "").trim();
                validateRemarks(remarks);
                recruiter.setRemarks(remarks);
            }

            return ResponseEntity.ok(toSafeMap(new RecruiterRef(recruiterRepository.save(recruiter))));
        }

        Student student = getStudentById(id);
        preventSelfModification(student.getEmail(), auth);

        if (!newPhone.isEmpty() && !newPhone.equals(student.getPhoneNumber())) {
            if (phoneExistsInAnyTable(newPhone)) {
                throw new AuthException("Mobile number is already registered.");
            }
            student.setPhoneNumber(newPhone);
        }

        student.setFirstName(nameParts[0]);
        student.setLastName(nameParts[1]);

        if (body.containsKey("rollNumber") && body.get("rollNumber") != null) {
            String roll = body.get("rollNumber").toString().trim().toUpperCase(Locale.ROOT);
            if (roll.isEmpty() || roll.length() > 50) {
                throw new AuthException("Invalid roll number.");
            }
            if (!roll.equalsIgnoreCase(student.getRollNumber())
                    && studentRepository.existsByRollNumberIgnoreCase(roll)) {
                throw new AuthException("Roll number is already registered.");
            }
            student.setRollNumber(roll);
        }

        if (body.containsKey("branch") && body.get("branch") != null) {
            String branch = body.get("branch").toString().trim().toUpperCase(Locale.ROOT);
            if (branch.isEmpty() || branch.length() > 100) {
                throw new AuthException("Invalid branch.");
            }
            student.setBranch(branch);
        }

        if (body.containsKey("cgpa") && body.get("cgpa") != null) {
            String rawCgpa = body.get("cgpa").toString().trim();
            if (!rawCgpa.isEmpty()) {
                student.setCgpa(parseCgpa(rawCgpa));
            }
        }

        if (body.containsKey("skills")) {
            String skills = Objects.toString(body.get("skills"), "").trim();
            if (skills.length() > 4000) {
                throw new AuthException("Skills information is too long.");
            }
            student.setSkills(skills);
        }

        if (body.containsKey("remarks")) {
            String remarks = Objects.toString(body.get("remarks"), "").trim();
            validateRemarks(remarks);
            student.setRemarks(remarks);
        }

        return ResponseEntity.ok(toSafeMap(new StudentRef(studentRepository.save(student))));
    }

    @PatchMapping("/{id}/block")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    @Transactional
    public ResponseEntity<?> toggleUserBlock(
            @PathVariable Long id,
            @RequestParam(defaultValue = "STUDENT") String role,
            @RequestBody(required = false) Map<String, Object> body,
            Authentication auth) {

        validatePositiveId(id, "User ID");
        Role targetRole = parseManagedRole(role, isSuperAdmin(auth));

        if (targetRole == Role.ADMIN) {
            Admin admin = getAdminById(id);
            preventSelfModification(admin.getEmail(), auth);

            boolean nextBlocked = (body != null && body.get("blocked") != null)
                    ? parseBoolean(body.get("blocked"), "blocked")
                    : !admin.isBlocked();

            admin.setBlocked(nextBlocked);
            return ResponseEntity.ok(toSafeMap(new AdminRef(adminRepository.save(admin))));
        }

        if (targetRole == Role.RECRUITER) {
            Recruiter recruiter = getRecruiterById(id);
            preventSelfModification(recruiter.getEmail(), auth);

            boolean nextBlocked = (body != null && body.get("blocked") != null)
                    ? parseBoolean(body.get("blocked"), "blocked")
                    : !recruiter.isBlocked();

            recruiter.setBlocked(nextBlocked);

            if (body != null && body.get("remarks") != null) {
                String remarks = body.get("remarks").toString().trim();
                validateRemarks(remarks);
                recruiter.setRemarks(remarks);
            }

            return ResponseEntity.ok(toSafeMap(new RecruiterRef(recruiterRepository.save(recruiter))));
        }

        Student student = getStudentById(id);
        preventSelfModification(student.getEmail(), auth);

        boolean nextBlocked = (body != null && body.get("blocked") != null)
                ? parseBoolean(body.get("blocked"), "blocked")
                : !student.isBlocked();

        student.setBlocked(nextBlocked);

        if (body != null && body.get("remarks") != null) {
            String remarks = body.get("remarks").toString().trim();
            validateRemarks(remarks);
            student.setRemarks(remarks);
        }

        return ResponseEntity.ok(toSafeMap(new StudentRef(studentRepository.save(student))));
    }

    @PatchMapping("/{id}/remarks")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    @Transactional
    public ResponseEntity<?> updateAdminRemarks(
            @PathVariable Long id,
            @RequestParam(defaultValue = "STUDENT") String role,
            @RequestBody(required = false) Map<String, Object> body) {

        validatePositiveId(id, "User ID");

        if (body == null) {
            throw new AuthException("Remarks details are required.");
        }

        Role targetRole = parseManagedRole(role, false);
        String remarks = Objects.toString(body.get("remarks"), "").trim();
        validateRemarks(remarks);

        boolean notify = body.get("notifyEmail") != null
                && parseBoolean(body.get("notifyEmail"), "notifyEmail");

        if (targetRole == Role.RECRUITER) {
            Recruiter recruiter = getRecruiterById(id);
            recruiter.setRemarks(remarks);
            Recruiter saved = recruiterRepository.save(recruiter);

            if (notify && !remarks.isEmpty()) {
                emailService.sendDirectCommunicationEmail(
                        saved.getEmail(),
                        saved.getFullName(),
                        "University Placement Cell",
                        "Official Placement Cell Remark",
                        remarks
                );
            }

            return ResponseEntity.ok(toSafeMap(new RecruiterRef(saved)));
        }

        Student student = getStudentById(id);
        student.setRemarks(remarks);
        Student saved = studentRepository.save(student);

        if (notify && !remarks.isEmpty()) {
            emailService.sendDirectCommunicationEmail(
                    saved.getEmail(),
                    saved.getFullName(),
                    "University Placement Cell",
                    "Official Placement Cell Remark",
                    remarks
            );
        }

        return ResponseEntity.ok(toSafeMap(new StudentRef(saved)));
    }

    @PostMapping({"/{id}/communicate", "/{id}/email"})
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<?> adminCommunicate(
            @PathVariable Long id,
            @RequestParam(defaultValue = "STUDENT") String role,
            @RequestBody(required = false) Map<String, String> body,
            Authentication auth) {

        validatePositiveId(id, "User ID");

        if (body == null) {
            throw new AuthException("Communication details are required.");
        }

        Role targetRole = parseManagedRole(role, isSuperAdmin(auth));
        String rawSubject = Objects.toString(body.get("subject"), "").trim();
        String subject = rawSubject.isEmpty() ? "Notice from Placement Cell" : rawSubject;
        String message = Objects.toString(body.get("message"), "").trim();
        validateCommunication(subject, message);

        if (targetRole == Role.ADMIN) {
            Admin admin = getAdminById(id);
            emailService.sendDirectCommunicationEmail(
                    admin.getEmail(),
                    admin.getFullName(),
                    "CampusConnect Super Administration",
                    subject,
                    message
            );
            return ResponseEntity.ok(
                    Map.of("message", "Email dispatched to " + admin.getFullName() + ".")
            );
        }

        if (targetRole == Role.RECRUITER) {
            Recruiter recruiter = getRecruiterById(id);
            emailService.sendDirectCommunicationEmail(
                    recruiter.getEmail(),
                    recruiter.getFullName(),
                    "University Placement Cell",
                    subject,
                    message
            );
            return ResponseEntity.ok(
                    Map.of("message", "Email dispatched to " + recruiter.getFullName() + ".")
            );
        }

        Student student = getStudentById(id);
        emailService.sendDirectCommunicationEmail(
                student.getEmail(),
                student.getFullName(),
                "University Placement Cell",
                subject,
                message
        );

        return ResponseEntity.ok(
                Map.of("message", "Email dispatched to " + student.getFullName() + ".")
        );
    }

    @PatchMapping("/{id}/contact-change")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    @Transactional
    public ResponseEntity<?> reviewContactChange(
            @PathVariable Long id,
            @RequestBody(required = false) Map<String, Boolean> body) {

        validatePositiveId(id, "User ID");

        if (body == null || body.get("approve") == null) {
            throw new AuthException("An approval decision is required.");
        }

        Student student = getStudentById(id);

        if (!"PENDING".equals(student.getProfileChangeStatus())) {
            throw new AuthException("No pending contact update request for this user.");
        }

        if (Boolean.TRUE.equals(body.get("approve"))) {
            if (student.getRequestedEmail() != null && !student.getRequestedEmail().isBlank()) {
                if (emailExistsInAnyTable(student.getRequestedEmail())) {
                    throw new AuthException("Requested email is now taken by another account.");
                }
                student.setEmail(student.getRequestedEmail());
            }

            if (student.getRequestedPhoneNumber() != null && !student.getRequestedPhoneNumber().isBlank()) {
                if (phoneExistsInAnyTable(student.getRequestedPhoneNumber())) {
                    throw new AuthException("Requested mobile number is now taken by another account.");
                }
                student.setPhoneNumber(student.getRequestedPhoneNumber());
            }

            student.setProfileChangeStatus("APPROVED");
        } else {
            student.setProfileChangeStatus("REJECTED");
        }

        student.setRequestedEmail(null);
        student.setRequestedPhoneNumber(null);

        return ResponseEntity.ok(toSafeMap(new StudentRef(studentRepository.save(student))));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    @Transactional
    public ResponseEntity<?> deleteUser(
            @PathVariable Long id,
            @RequestParam(defaultValue = "STUDENT") String role,
            Authentication auth) {

        validatePositiveId(id, "User ID");
        Role targetRole = parseManagedRole(role, isSuperAdmin(auth));

        if (targetRole == Role.ADMIN) {
            Admin admin = getAdminById(id);
            preventSelfModification(admin.getEmail(), auth);
            adminRepository.delete(admin);

            return ResponseEntity.ok(
                    Map.of("message", "Placement Cell admin removed from CampusConnect.")
            );
        }

        if (targetRole == Role.RECRUITER) {
            Recruiter recruiter = getRecruiterById(id);
            preventSelfModification(recruiter.getEmail(), auth);

            recruiterActionRepository.deleteByRecruiterId(id);

            List<JobDrive> drives = jobDriveRepository.findByRecruiterIdOrderByCreatedAtDesc(id);
            Set<Long> driveIds = drives.stream()
                    .map(JobDrive::getId)
                    .filter(Objects::nonNull)
                    .collect(Collectors.toSet());

            if (!driveIds.isEmpty()) {
                jobApplicationRepository.deleteByDriveIdIn(driveIds);
                jobDriveRepository.deleteAll(drives);
            }

            recruiterRepository.delete(recruiter);

            return ResponseEntity.ok(
                    Map.of("message", "Hiring partner removed from CampusConnect.")
            );
        }

        Student student = getStudentById(id);
        preventSelfModification(student.getEmail(), auth);

        recruiterActionRepository.deleteByStudentId(id);
        jobApplicationRepository.deleteByStudentId(id);
        studentRepository.delete(student);

        return ResponseEntity.ok(
                Map.of("message", "Student removed from CampusConnect.")
        );
    }

    @GetMapping("/students")
    @PreAuthorize("hasRole('RECRUITER')")
    @Transactional(readOnly = true)
    public ResponseEntity<?> getRegisteredStudentsForRecruiter(Authentication auth) {
        Recruiter recruiter = resolveRecruiterByEmail(requireAuthenticatedUser(auth));

        if (recruiter.isBlocked()) {
            throw new AuthException("Your account is currently suspended.");
        }

        Map<Long, RecruiterStudentAction> actionByStudentId =
                recruiterActionRepository.findByRecruiter(recruiter)
                        .stream()
                        .filter(action -> action.getStudent() != null && action.getStudent().getId() != null)
                        .collect(Collectors.toMap(
                                action -> action.getStudent().getId(),
                                Function.identity(),
                                (existing, replacement) -> replacement
                        ));

        List result = new ArrayList<>();

        for (Student student : studentRepository.findAll()) {
            if (student.isBlocked()) {
                continue;
            }

            Map<String, Object> row = toRecruiterStudentMap(student);
            RecruiterStudentAction action = actionByStudentId.get(student.getId());

            row.put("recruiterShortlisted", action != null && action.isShortlisted());
            row.put("recruiterBlocked", action != null && action.isBlocked());
            row.put("recruiterRemarks", action != null && action.getRemarks() != null ? action.getRemarks() : "");

            result.add(row);
        }

        return ResponseEntity.ok(result);
    }

    @PatchMapping("/students/{studentId}/action")
    @PreAuthorize("hasRole('RECRUITER')")
    @Transactional
    public ResponseEntity<?> updateRecruiterStudentAction(
            @PathVariable Long studentId,
            @RequestBody(required = false) Map<String, Object> body,
            Authentication auth) {

        validatePositiveId(studentId, "Student ID");

        if (body == null || body.isEmpty()) {
            throw new AuthException("Student action details are required.");
        }

        Recruiter recruiter = resolveRecruiterByEmail(requireAuthenticatedUser(auth));
        ensureRecruiterActive(recruiter);

        Student student = getStudentById(studentId);

        RecruiterStudentAction action =
                recruiterActionRepository.findByRecruiterAndStudent(recruiter, student)
                        .orElseGet(() -> RecruiterStudentAction.builder()
                                .recruiter(recruiter)
                                .student(student)
                                .build());

        if (body.containsKey("shortlisted")) {
            action.setShortlisted(parseBoolean(body.get("shortlisted"), "shortlisted"));
        }

        if (body.containsKey("blocked")) {
            action.setBlocked(parseBoolean(body.get("blocked"), "blocked"));
        }

        if (body.containsKey("remarks")) {
            String remarks = Objects.toString(body.get("remarks"), "").trim();
            validateRemarks(remarks);
            action.setRemarks(remarks);
        }

        RecruiterStudentAction saved = recruiterActionRepository.save(action);

        return ResponseEntity.ok(
                Map.of(
                        "studentId", student.getId(),
                        "recruiterShortlisted", saved.isShortlisted(),
                        "recruiterBlocked", saved.isBlocked(),
                        "recruiterRemarks", saved.getRemarks() != null ? saved.getRemarks() : ""
                )
        );
    }

    @PostMapping("/students/{studentId}/communicate")
    @PreAuthorize("hasRole('RECRUITER')")
    @Transactional(readOnly = true)
    public ResponseEntity<?> recruiterCommunicate(
            @PathVariable Long studentId,
            @RequestBody(required = false) Map<String, String> body,
            Authentication auth) {

        validatePositiveId(studentId, "Student ID");

        if (body == null) {
            throw new AuthException("Communication details are required.");
        }

        Recruiter recruiter = resolveRecruiterByEmail(requireAuthenticatedUser(auth));
        ensureRecruiterActive(recruiter);

        Student student = getStudentById(studentId);

        if (student.isBlocked()) {
            throw new AuthException("This student account is currently suspended.");
        }

        RecruiterStudentAction action =
                recruiterActionRepository.findByRecruiterAndStudent(recruiter, student)
                        .orElse(null);

        if (action != null && action.isBlocked()) {
            throw new AuthException("You have blocked this student and cannot contact them.");
        }

        String companyLabel = (recruiter.getCompanyName() != null && !recruiter.getCompanyName().isBlank())
                ? recruiter.getCompanyName().trim()
                : "Hiring Partner";

        String rawSubject = Objects.toString(body.get("subject"), "").trim();
        String subject = rawSubject.isEmpty() ? "Opportunity from " + companyLabel : rawSubject;
        String message = Objects.toString(body.get("message"), "").trim();

        validateCommunication(subject, message);

        String senderLabel = recruiter.getFullName() + " (" + companyLabel + ")";

        emailService.sendDirectCommunicationEmail(
                student.getEmail(),
                student.getFullName(),
                senderLabel,
                subject,
                message
        );

        return ResponseEntity.ok(
                Map.of("message", "Message sent to " + student.getFullName() + ".")
        );
    }

    private String[] extractFirstAndLastName(Map<String, Object> body) {
        String rawFirst = Objects.toString(body.get("firstName"), "").trim();
        String rawLast = Objects.toString(body.get("lastName"), "").trim();

        if (!rawFirst.isEmpty() || !rawLast.isEmpty()) {
            String first = AuthService.sanitizeAndTitleCaseName(rawFirst, "First name");
            String last = AuthService.sanitizeAndTitleCaseName(rawLast, "Last name");
            return new String[] { first, last };
        }

        String rawFullName = Objects.toString(body.get("fullName"), "");
        String sanitizedFullName = AuthService.sanitizeAndTitleCaseName(rawFullName, "Full name");
        return splitFullName(sanitizedFullName);
    }

    private String[] splitFullName(String fullName) {
        String trimmed = fullName == null ? "" : fullName.trim();
        int spaceIdx = trimmed.indexOf(' ');
        if (spaceIdx <= 0) {
            return new String[] { trimmed, "User" };
        }
        return new String[] {
                trimmed.substring(0, spaceIdx).trim(),
                trimmed.substring(spaceIdx + 1).trim()
        };
    }

    private boolean isSuperAdmin(Authentication auth) {
        if (auth == null || auth.getAuthorities() == null) {
            return false;
        }
        return auth.getAuthorities().stream()
                .anyMatch(a -> "ROLE_SUPER_ADMIN".equals(a.getAuthority()));
    }

    private Role parseManagedRole(String rawRole, boolean allowAdmin) {
        try {
            Role parsed = Role.valueOf(rawRole.trim().toUpperCase(Locale.ROOT));
            if (parsed == Role.STUDENT || parsed == Role.RECRUITER) {
                return parsed;
            }
            if (allowAdmin && parsed == Role.ADMIN) {
                return parsed;
            }
        } catch (RuntimeException ignored) {
            // Fall through to AuthException
        }
        throw new AuthException(
                allowAdmin
                        ? "Role must be ADMIN, RECRUITER, or STUDENT."
                        : "Role must be STUDENT or RECRUITER."
        );
    }

    private boolean emailExistsInAnyTable(String email) {
        String normalized = email.trim().toLowerCase(Locale.ROOT);
        return superAdminRepository.existsByEmailIgnoreCase(normalized)
                || adminRepository.existsByEmailIgnoreCase(normalized)
                || recruiterRepository.existsByEmailIgnoreCase(normalized)
                || studentRepository.existsByEmailIgnoreCase(normalized);
    }

    private boolean phoneExistsInAnyTable(String phone) {
        String normalized = phone.trim();
        return superAdminRepository.existsByPhoneNumber(normalized)
                || adminRepository.existsByPhoneNumber(normalized)
                || recruiterRepository.existsByPhoneNumber(normalized)
                || studentRepository.existsByPhoneNumber(normalized);
    }

    private AccountRecord resolveAccountByEmail(String email) {
        String normalized = email.trim().toLowerCase(Locale.ROOT);
        return superAdminRepository.findByEmailIgnoreCase(normalized)
                .<AccountRecord>map(SuperAdminRef::new)
                .or(() -> adminRepository.findByEmailIgnoreCase(normalized).map(AdminRef::new))
                .or(() -> recruiterRepository.findByEmailIgnoreCase(normalized).map(RecruiterRef::new))
                .or(() -> studentRepository.findByEmailIgnoreCase(normalized).map(StudentRef::new))
                .orElseThrow(() -> new AuthException("User not found."));
    }

    private Student resolveStudentByEmail(String email) {
        String normalized = email.trim().toLowerCase(Locale.ROOT);
        return studentRepository.findByEmailIgnoreCase(normalized)
                .orElseThrow(() -> new AuthException("Student not found."));
    }

    private Recruiter resolveRecruiterByEmail(String email) {
        String normalized = email.trim().toLowerCase(Locale.ROOT);
        return recruiterRepository.findByEmailIgnoreCase(normalized)
                .orElseThrow(() -> new AuthException("Recruiter not found."));
    }

    private Admin getAdminById(Long id) {
        return adminRepository.findById(id)
                .orElseThrow(() -> new AuthException("Placement Cell admin not found."));
    }

    private Student getStudentById(Long id) {
        return studentRepository.findById(id)
                .orElseThrow(() -> new AuthException("Student not found."));
    }

    private Recruiter getRecruiterById(Long id) {
        return recruiterRepository.findById(id)
                .orElseThrow(() -> new AuthException("Hiring partner not found."));
    }

    private void validatePositiveId(Long id, String fieldName) {
        if (id == null || id <= 0) {
            throw new AuthException(fieldName + " must be a positive number.");
        }
    }

    private String requireAuthenticatedUser(Authentication auth) {
        if (auth == null
                || !auth.isAuthenticated()
                || auth.getName() == null
                || auth.getName().isBlank()) {
            throw new AccessDeniedException("Authentication is required.");
        }
        return auth.getName().trim();
    }

    private void preventSelfModification(String targetEmail, Authentication auth) {
        if (auth != null && auth.getName() != null
                && targetEmail != null
                && auth.getName().trim().equalsIgnoreCase(targetEmail.trim())) {
            throw new AuthException("You cannot modify or remove your own account.");
        }
    }

    private double parseCgpa(String raw) {
        try {
            double val = Double.parseDouble(raw);
            if (Double.isNaN(val) || Double.isInfinite(val) || val < 0.0 || val > 10.0) {
                throw new AuthException("CGPA must be between 0.0 and 10.0.");
            }
            return val;
        } catch (NumberFormatException ex) {
            throw new AuthException("Invalid CGPA value.");
        }
    }

    private void validateResumeUrl(String url) {
        try {
            URI uri = URI.create(url);
            String scheme = uri.getScheme();
            if (scheme == null
                    || (!"http".equalsIgnoreCase(scheme) && !"https".equalsIgnoreCase(scheme))
                    || uri.getHost() == null || uri.getHost().isBlank()) {
                throw new AuthException("Resume URL must use http or https with a valid host.");
            }
        } catch (IllegalArgumentException ex) {
            throw new AuthException("Invalid resume URL.");
        }
    }

    private boolean parseBoolean(Object raw, String fieldName) {
        if (raw instanceof Boolean boolVal) {
            return boolVal;
        }
        if (raw instanceof String strVal) {
            String trimmed = strVal.trim().toLowerCase(Locale.ROOT);
            if ("true".equals(trimmed)) return true;
            if ("false".equals(trimmed)) return false;
        }
        throw new AuthException("Invalid boolean value for " + fieldName + ".");
    }

    private void validateRemarks(String remarks) {
        if (remarks.length() > MAX_REMARKS_LENGTH) {
            throw new AuthException("Remarks cannot exceed " + MAX_REMARKS_LENGTH + " characters.");
        }
    }

    private void validateCommunication(String subject, String message) {
        if (subject.length() > MAX_SUBJECT_LENGTH) {
            throw new AuthException("Subject cannot exceed " + MAX_SUBJECT_LENGTH + " characters.");
        }
        if (message.isEmpty()) {
            throw new AuthException("Message body is required.");
        }
        if (message.length() > MAX_MESSAGE_LENGTH) {
            throw new AuthException("Message cannot exceed " + MAX_MESSAGE_LENGTH + " characters.");
        }
    }

    private void ensureRecruiterActive(Recruiter recruiter) {
        if (recruiter.isBlocked()) {
            throw new AuthException("Your account is currently suspended.");
        }
    }

    private Map<String, Object> toSafeMap(AccountRecord account) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", account.id());
        map.put("firstName", account.firstName());
        map.put("lastName", account.lastName());
        map.put("fullName", account.fullName());
        map.put("email", account.email());
        map.put("phoneNumber", account.phoneNumber());
        map.put("role", account.role() != null ? account.role().name() : null);
        map.put("rollNumber", account.rollNumber());
        map.put("branch", account.branch());
        map.put("cgpa", account.cgpa());
        map.put("companyName", account.companyName());
        map.put("skills", account.skills());
        map.put("resumeUrl", account.resumeUrl());
        map.put("blocked", account.blocked());
        map.put("remarks", account.remarks());
        map.put("requestedEmail", account.requestedEmail());
        map.put("requestedPhoneNumber", account.requestedPhoneNumber());
        map.put("profileChangeReason", account.profileChangeReason());
        map.put("profileChangeStatus", account.profileChangeStatus());
        return map;
    }

    private Map<String, Object> toRecruiterStudentMap(Student student) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", student.getId());
        map.put("firstName", student.getFirstName());
        map.put("lastName", student.getLastName());
        map.put("fullName", student.getFullName());
        map.put("email", student.getEmail());
        map.put("phoneNumber", student.getPhoneNumber());
        map.put("rollNumber", student.getRollNumber());
        map.put("branch", student.getBranch());
        map.put("cgpa", student.getCgpa());
        map.put("skills", student.getSkills());
        map.put("resumeUrl", student.getResumeUrl());
        return map;
    }
}