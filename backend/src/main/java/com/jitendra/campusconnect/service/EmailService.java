package com.jitendra.campusconnect.service;

import jakarta.mail.internet.MimeMessage;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
@Slf4j
public class EmailService {

    private static final String DEFAULT_FROM_EMAIL = "noreply@campusconnect.edu";
    private static final DateTimeFormatter DATE_FORMATTER =
            DateTimeFormatter.ofPattern("dd MMM yyyy", Locale.ENGLISH);

    private final JavaMailSender mailSender;

    @Value("${spring.mail.username:noreply@campusconnect.edu}")
    private String fromEmail;

    @Value("${app.frontend.url:http://localhost:5173}")
    private String frontendUrl;

    public record StudentRecipient(String email, String fullName) {}

    // --------------------------------------------------
    // COMMON HTML ESCAPING
    // --------------------------------------------------

    private String escapeHtml(String input) {
        if (input == null) {
            return "";
        }

        return input
                .replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("\"", "&quot;")
                .replace("'", "&#39;");
    }

    private String escapeHtmlWithBreaks(String input) {
        if (input == null) {
            return "";
        }

        return escapeHtml(input)
                .replace("\r\n", "<br/>")
                .replace("\n", "<br/>")
                .replace("\r", "<br/>");
    }

    // --------------------------------------------------
    // COMMON SUBJECT & ADDRESS SANITIZATION
    // --------------------------------------------------

    private String safeSubject(String subject) {
        if (subject == null || subject.isBlank()) {
            return "CampusConnect Notification";
        }

        // Prevent CRLF/header injection.
        return subject
                .replace("\r", "")
                .replace("\n", "")
                .trim();
    }

    private String safeAddress(String address) {
        if (address == null) {
            return "";
        }
        return address
                .replace("\r", "")
                .replace("\n", "")
                .trim();
    }

    private String resolveFromEmail() {
        String sanitized = safeAddress(fromEmail);
        return sanitized.isEmpty() ? DEFAULT_FROM_EMAIL : sanitized;
    }

    private String fallbackText(String value, String fallback) {
        return (value == null || value.isBlank()) ? fallback : value.trim();
    }

    private String formatCgpa(Double minCgpa) {
        if (minCgpa == null || !Double.isFinite(minCgpa) || minCgpa <= 0.0) {
            return "No minimum CGPA";
        }
        return String.format(Locale.ROOT, "Min %.2f CGPA", minCgpa);
    }

    private String formatDeadline(LocalDate deadline) {
        return deadline == null
                ? "To be announced"
                : deadline.format(DATE_FORMATTER);
    }

    // --------------------------------------------------
    // COMMON DASHBOARD LINK
    // --------------------------------------------------

    private String getDashboardLink() {
        String baseUrl = frontendUrl == null || frontendUrl.isBlank()
                ? "http://localhost:5173"
                : frontendUrl.trim();

        while (baseUrl.endsWith("/")) {
            baseUrl = baseUrl.substring(0, baseUrl.length() - 1);
        }

        return escapeHtml(baseUrl + "/dashboard");
    }

    // --------------------------------------------------
    // COMMON EMAIL DELIVERY
    // --------------------------------------------------

    private void sendHtmlEmail(
            String toEmail,
            String subject,
            String html,
            String emailType,
            boolean rethrowOnFailure) {

        String sanitizedRecipient = safeAddress(toEmail);

        if (sanitizedRecipient.isEmpty()) {
            log.warn("{} email skipped because recipient address is empty.", emailType);
            if (rethrowOnFailure) {
                throw new AuthException("Recipient email address is required.");
            }
            return;
        }

        try {
            MimeMessage message = mailSender.createMimeMessage();

            MimeMessageHelper helper = new MimeMessageHelper(
                    message,
                    true,
                    "UTF-8"
            );

            helper.setFrom(resolveFromEmail());
            helper.setTo(sanitizedRecipient);
            helper.setSubject(safeSubject(subject));
            helper.setText(html, true);

            mailSender.send(message);

            log.info("{} email successfully sent.", emailType);
        } catch (Exception ex) {
            /*
             * Never log OTPs, passwords, email contents,
             * or SMTP exception messages here.
             */
            log.error(
                    "{} email delivery failed. Error type: {}",
                    emailType,
                    ex.getClass().getSimpleName()
            );

            if (rethrowOnFailure) {
                throw new AuthException(
                        "Unable to send verification email right now. Please try again later."
                );
            }
        }
    }

    // --------------------------------------------------
    // REGISTRATION / PASSWORD RESET OTP EMAIL (SYNCHRONOUS)
    // --------------------------------------------------

    public void sendOtpEmail(
            String toEmail,
            String fullName,
            String otp,
            String purpose) {

        String cleanPurpose = fallbackText(purpose, "Account Verification")
                .replace("\r", "")
                .replace("\n", "")
                .trim();
        String safePurpose = escapeHtml(cleanPurpose);
        String safeName = escapeHtml(fallbackText(fullName, "User"));
        String safeOtp = escapeHtml(otp);

        String subject = "CampusConnect — " + cleanPurpose + " Verification Code";

        String html = """
                <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 520px; margin: auto; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">

                  <div style="background: linear-gradient(135deg, #0f172a, #1d4ed8); padding: 24px; color: #ffffff;">
                    <h2 style="margin: 0; font-size: 20px;">CampusConnect Placement Portal</h2>
                    <p style="margin: 4px 0 0; font-size: 13px;">%s</p>
                  </div>

                  <div style="padding: 28px; color: #1e293b;">
                    <p>Hi <strong>%s</strong>,</p>

                    <p>Use the 6-digit verification code below within <strong>10 minutes</strong>:</p>

                    <div style="margin: 24px 0; text-align: center;">
                      <span style="display: inline-block; font-size: 28px; font-weight: 700; letter-spacing: 8px; padding: 14px 28px; background: #f1f5f9; color: #1d4ed8; border-radius: 8px; border: 1px dashed #93c5fd;">
                        %s
                      </span>
                    </div>

                    <p style="font-size: 13px; color: #64748b;">
                      If you did not request this, you can safely ignore this email.
                    </p>
                  </div>
                </div>
                """.formatted(
                safePurpose,
                safeName,
                safeOtp
        );

        sendHtmlEmail(
                toEmail,
                subject,
                html,
                "OTP",
                true
        );
    }

    // --------------------------------------------------
    // DIRECT COMMUNICATION EMAIL
    // --------------------------------------------------

    @Async
    public void sendDirectCommunicationEmail(
            String toEmail,
            String recipientName,
            String senderLabel,
            String subjectLine,
            String messageBody) {

        String html = """
                <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 560px; margin: auto; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">

                  <div style="background: linear-gradient(135deg, #0f172a, #1d4ed8); padding: 22px 26px; color: #ffffff;">
                    <h2 style="margin: 0; font-size: 19px;">CampusConnect Official Communication</h2>
                    <p style="margin: 4px 0 0; font-size: 13px;">From: %s</p>
                  </div>

                  <div style="padding: 26px; color: #1e293b; line-height: 1.6;">
                    <p style="margin-top: 0;">Dear <strong>%s</strong>,</p>

                    <div style="background: #f8fafc; border-left: 4px solid #1d4ed8; padding: 14px 18px; border-radius: 6px; margin: 18px 0;">
                      %s
                    </div>

                    <p style="font-size: 12px; color: #64748b; margin-bottom: 0;">
                      Sent via CampusConnect University Placement &amp; Recruitment Portal.
                    </p>
                  </div>
                </div>
                """.formatted(
                escapeHtml(fallbackText(senderLabel, "CampusConnect Administration")),
                escapeHtml(fallbackText(recipientName, "User")),
                escapeHtmlWithBreaks(messageBody)
        );

        sendHtmlEmail(
                toEmail,
                "CampusConnect — " + safeSubject(subjectLine),
                html,
                "Direct communication",
                false
        );
    }

    // --------------------------------------------------
    // NEW DRIVE PENDING APPROVAL - ADMIN
    // --------------------------------------------------

    @Async
    public void sendDrivePendingApprovalToAdmin(
            String recipientAdminEmail,
            String adminName,
            String recruiterName,
            String recruiterEmail,
            String companyName,
            String jobRole,
            String location,
            String ctcPackage,
            Double minCgpa,
            String eligibleBranches,
            LocalDate deadline) {

        String pkgDisplay = fallbackText(ctcPackage, "As per company norms");
        String branchesDisplay = fallbackText(eligibleBranches, "All Branches");
        String locationDisplay = fallbackText(location, "Not specified");
        String companyDisplay = fallbackText(companyName, "Organization");
        String roleDisplay = fallbackText(jobRole, "Placement Drive");

        String html = """
                <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 580px; margin: auto; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">

                  <div style="background: linear-gradient(135deg, #0f172a, #b91c1c); padding: 22px 26px; color: #ffffff;">
                    <h2 style="margin: 0; font-size: 19px;">Placement Drive Verification Required</h2>
                    <p style="margin: 4px 0 0; font-size: 13px;">Placement Cell Governance Queue</p>
                  </div>

                  <div style="padding: 26px; color: #1e293b; line-height: 1.6;">
                    <p>Dear <strong>%s</strong>,</p>

                    <p>
                      Hiring Partner <strong>%s</strong> (%s) has submitted a new placement drive that requires Placement Cell verification before release to students:
                    </p>

                    <table style="width: 100%%; border-collapse: collapse; margin: 16px 0; font-size: 14px; background: #f8fafc;">

                      <tr>
                        <td style="padding: 8px 12px;">Organization</td>
                        <td style="padding: 8px 12px; font-weight: 600;">%s</td>
                      </tr>

                      <tr>
                        <td style="padding: 8px 12px;">Role Title</td>
                        <td style="padding: 8px 12px; font-weight: 600;">%s</td>
                      </tr>

                      <tr>
                        <td style="padding: 8px 12px;">Location</td>
                        <td style="padding: 8px 12px;">%s</td>
                      </tr>

                      <tr>
                        <td style="padding: 8px 12px;">Package</td>
                        <td style="padding: 8px 12px; font-weight: 600;">%s</td>
                      </tr>

                      <tr>
                        <td style="padding: 8px 12px;">Eligibility</td>
                        <td style="padding: 8px 12px;">%s • %s</td>
                      </tr>

                      <tr>
                        <td style="padding: 8px 12px;">Deadline</td>
                        <td style="padding: 8px 12px;">%s</td>
                      </tr>

                    </table>

                    <div style="text-align: center; margin: 24px 0 8px;">
                      <a href="%s" style="display: inline-block; background: #1d4ed8; color: #ffffff; text-decoration: none; font-weight: 600; padding: 12px 24px; border-radius: 8px;">
                        Review in Placement Cell Queue
                      </a>
                    </div>
                  </div>
                </div>
                """.formatted(
                escapeHtml(fallbackText(adminName, "Placement Cell Admin")),
                escapeHtml(fallbackText(recruiterName, "Hiring Partner")),
                escapeHtml(fallbackText(recruiterEmail, "")),
                escapeHtml(companyDisplay),
                escapeHtml(roleDisplay),
                escapeHtml(locationDisplay),
                escapeHtml(pkgDisplay),
                escapeHtml(formatCgpa(minCgpa)),
                escapeHtml(branchesDisplay),
                escapeHtml(formatDeadline(deadline)),
                getDashboardLink()
        );

        sendHtmlEmail(
                recipientAdminEmail,
                "CampusConnect Action Required — New Drive Pending Approval: "
                        + safeSubject(companyDisplay),
                html,
                "Pending drive approval",
                false
        );
    }

    // --------------------------------------------------
    // DRIVE APPROVED - RECRUITER
    // --------------------------------------------------

    @Async
    public void sendDriveApprovedToRecruiter(
            String recruiterEmail,
            String recruiterName,
            String companyName,
            String jobRole,
            String location,
            String ctcPackage,
            LocalDate deadline) {

        String pkgDisplay = fallbackText(ctcPackage, "As per company norms");
        String locationDisplay = fallbackText(location, "Not specified");
        String companyDisplay = fallbackText(companyName, "Organization");
        String roleDisplay = fallbackText(jobRole, "Placement Drive");

        String html = """
                <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 560px; margin: auto; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">

                  <div style="background: linear-gradient(135deg, #065f46, #15803d); padding: 22px 26px; color: #ffffff;">
                    <h2 style="margin: 0; font-size: 19px;">Placement Drive Approved &amp; Published</h2>
                    <p style="margin: 4px 0 0; font-size: 13px;">%s</p>
                  </div>

                  <div style="padding: 26px; color: #1e293b; line-height: 1.6;">
                    <p>Dear <strong>%s</strong>,</p>

                    <p>
                      The University Placement Cell has verified and approved your placement drive for
                      <strong>%s</strong> (%s). It is now live on the Student Portal and eligible students have been notified.
                    </p>

                    <div style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 8px; padding: 14px 18px; margin: 16px 0; font-size: 14px;">
                      <div><strong>Location:</strong> %s</div>
                      <div><strong>Package:</strong> %s</div>
                      <div><strong>Application Deadline:</strong> %s</div>
                    </div>

                    <div style="text-align: center; margin: 24px 0 8px;">
                      <a href="%s" style="display: inline-block; background: #1d4ed8; color: #ffffff; text-decoration: none; font-weight: 600; padding: 12px 24px; border-radius: 8px;">
                        Open Hiring Hub
                      </a>
                    </div>
                  </div>
                </div>
                """.formatted(
                escapeHtml(companyDisplay),
                escapeHtml(fallbackText(recruiterName, "Hiring Partner")),
                escapeHtml(roleDisplay),
                escapeHtml(companyDisplay),
                escapeHtml(locationDisplay),
                escapeHtml(pkgDisplay),
                escapeHtml(formatDeadline(deadline)),
                getDashboardLink()
        );

        sendHtmlEmail(
                recruiterEmail,
                "CampusConnect — Placement Drive Approved: "
                        + safeSubject(roleDisplay),
                html,
                "Drive approval",
                false
        );
    }

    // --------------------------------------------------
    // DRIVE REJECTED - RECRUITER
    // --------------------------------------------------

    @Async
    public void sendDriveRejectedToRecruiter(
            String recruiterEmail,
            String recruiterName,
            String companyName,
            String jobRole,
            String rejectionReason) {

        String companyDisplay = fallbackText(companyName, "Organization");
        String roleDisplay = fallbackText(jobRole, "Placement Drive");
        String reasonDisplay = fallbackText(
                rejectionReason,
                "The submitted drive did not meet Placement Cell compliance or verification guidelines."
        );

        String html = """
                <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 560px; margin: auto; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">

                  <div style="background: linear-gradient(135deg, #7f1d1d, #b91c1c); padding: 22px 26px; color: #ffffff;">
                    <h2 style="margin: 0; font-size: 19px;">Placement Drive Rejected</h2>
                    <p style="margin: 4px 0 0; font-size: 13px;">%s — %s</p>
                  </div>

                  <div style="padding: 26px; color: #1e293b; line-height: 1.6;">
                    <p>Dear <strong>%s</strong>,</p>

                    <p>
                      Your placement drive submission for <strong>%s</strong> at
                      <strong>%s</strong> was not approved by the University Placement Cell.
                    </p>

                    <div style="background: #fef2f2; border-left: 4px solid #dc2626; padding: 14px 18px; border-radius: 6px; margin: 18px 0;">
                      <div style="font-weight: 600; color: #991b1b; margin-bottom: 4px;">
                        Placement Cell Remarks / Reason:
                      </div>
                      <div>%s</div>
                    </div>

                    <p style="font-size: 13px; color: #64748b;">
                      You may submit a revised drive after addressing the remarks above.
                    </p>

                    <div style="text-align: center; margin: 22px 0 6px;">
                      <a href="%s" style="display: inline-block; background: #1e293b; color: #ffffff; text-decoration: none; font-weight: 600; padding: 11px 22px; border-radius: 8px;">
                        Return to Hiring Hub
                      </a>
                    </div>
                  </div>
                </div>
                """.formatted(
                escapeHtml(companyDisplay),
                escapeHtml(roleDisplay),
                escapeHtml(fallbackText(recruiterName, "Hiring Partner")),
                escapeHtml(roleDisplay),
                escapeHtml(companyDisplay),
                escapeHtmlWithBreaks(reasonDisplay),
                getDashboardLink()
        );

        sendHtmlEmail(
                recruiterEmail,
                "CampusConnect — Placement Drive Not Approved: "
                        + safeSubject(roleDisplay),
                html,
                "Drive rejection",
                false
        );
    }

    // --------------------------------------------------
    // NEW DRIVE ANNOUNCEMENT - STUDENTS
    // --------------------------------------------------

    @Async
    public void sendNewDriveAnnouncementToStudents(
            List<StudentRecipient> students,
            String companyName,
            String jobRole,
            String location,
            String ctcPackage,
            Double minCgpa,
            String eligibleBranches,
            LocalDate deadline,
            String description) {

        if (students == null || students.isEmpty()) {
            return;
        }

        String companyDisplay = fallbackText(companyName, "Organization");
        String roleDisplay = fallbackText(jobRole, "Placement Drive");
        String locationDisplay = fallbackText(location, "Not specified");
        String pkgDisplay = fallbackText(ctcPackage, "As per company norms");
        String branchesDisplay = fallbackText(eligibleBranches, "All Branches");
        String cgpaDisplay = (minCgpa == null || !Double.isFinite(minCgpa) || minCgpa <= 0.0)
                ? "None"
                : String.format(Locale.ROOT, "%.2f", minCgpa);
        String deadlineDisplay = formatDeadline(deadline);
        String descDisplay = fallbackText(
                description,
                "Log in to CampusConnect to inspect the full role overview and Job Description."
        );

        String portalLink = getDashboardLink();
        String senderAddress = resolveFromEmail();

        int successCount = 0;
        int failureCount = 0;

        for (StudentRecipient student : students) {
            String recipientEmail = (student == null) ? "" : safeAddress(student.email());

            if (recipientEmail.isEmpty()) {
                failureCount++;
                continue;
            }

            String studentNameDisplay = fallbackText(student.fullName(), "Student");

            String html = """
                    <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 580px; margin: auto; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">

                      <div style="background: linear-gradient(135deg, #0f172a, #1d4ed8); padding: 24px 26px; color: #ffffff;">
                        <p style="margin: 0 0 4px; font-size: 12px; text-transform: uppercase; letter-spacing: 1px;">
                          New Campus Placement Opportunity
                        </p>
                        <h2 style="margin: 0; font-size: 21px;">%s — %s</h2>
                      </div>

                      <div style="padding: 26px; color: #1e293b; line-height: 1.6;">
                        <p>Dear <strong>%s</strong>,</p>

                        <p>
                          A new placement drive has been verified by the Placement Cell and is now open for applications on <strong>CampusConnect</strong>:
                        </p>

                        <table style="width: 100%%; border-collapse: collapse; margin: 16px 0; font-size: 14px; background: #f8fafc;">

                          <tr>
                            <td style="padding: 8px 12px;">Company</td>
                            <td style="padding: 8px 12px; font-weight: 600;">%s</td>
                          </tr>

                          <tr>
                            <td style="padding: 8px 12px;">Role</td>
                            <td style="padding: 8px 12px; font-weight: 600;">%s</td>
                          </tr>

                          <tr>
                            <td style="padding: 8px 12px;">Package</td>
                            <td style="padding: 8px 12px; font-weight: 600;">%s</td>
                          </tr>

                          <tr>
                            <td style="padding: 8px 12px;">Location</td>
                            <td style="padding: 8px 12px;">%s</td>
                          </tr>

                          <tr>
                            <td style="padding: 8px 12px;">Min CGPA</td>
                            <td style="padding: 8px 12px; font-weight: 600;">%s</td>
                          </tr>

                          <tr>
                            <td style="padding: 8px 12px;">Eligible Branches</td>
                            <td style="padding: 8px 12px;">%s</td>
                          </tr>

                          <tr>
                            <td style="padding: 8px 12px;">Apply Before</td>
                            <td style="padding: 8px 12px; font-weight: 600;">%s</td>
                          </tr>

                        </table>

                        <p style="font-size: 13px; color: #475569; background: #f1f5f9; padding: 12px 14px; border-radius: 8px;">
                          %s
                        </p>

                        <div style="text-align: center; margin: 26px 0 8px;">
                          <a href="%s" style="display: inline-block; background: #1d4ed8; color: #ffffff; text-decoration: none; font-weight: 600; padding: 13px 26px; border-radius: 8px;">
                            Review Drive &amp; Apply on CampusConnect
                          </a>
                        </div>
                      </div>
                    </div>
                    """.formatted(
                    escapeHtml(companyDisplay),
                    escapeHtml(roleDisplay),
                    escapeHtml(studentNameDisplay),
                    escapeHtml(companyDisplay),
                    escapeHtml(roleDisplay),
                    escapeHtml(pkgDisplay),
                    escapeHtml(locationDisplay),
                    escapeHtml(cgpaDisplay),
                    escapeHtml(branchesDisplay),
                    escapeHtml(deadlineDisplay),
                    escapeHtmlWithBreaks(descDisplay),
                    portalLink
            );

            try {
                MimeMessage message = mailSender.createMimeMessage();

                MimeMessageHelper helper = new MimeMessageHelper(
                        message,
                        true,
                        "UTF-8"
                );

                helper.setFrom(senderAddress);
                helper.setTo(recipientEmail);
                helper.setSubject(
                        safeSubject(
                                "CampusConnect — New Placement Drive: "
                                        + companyDisplay + " (" + roleDisplay + ")"
                        )
                );

                helper.setText(html, true);

                mailSender.send(message);

                successCount++;
            } catch (Exception ex) {
                failureCount++;

                log.warn(
                        "Drive announcement delivery failed. Error type: {}",
                        ex.getClass().getSimpleName()
                );
            }
        }

        log.info(
                "Drive announcement processing completed. Successful: {}, Failed: {}",
                successCount,
                failureCount
        );
    }
}