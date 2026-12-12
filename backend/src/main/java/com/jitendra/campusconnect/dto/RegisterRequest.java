package com.jitendra.campusconnect.dto;

import com.jitendra.campusconnect.entity.Role;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.Locale;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.ToString;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class RegisterRequest {

    @Size(max = 75, message = "First name cannot exceed 75 characters")
    private String firstName;

    @Size(max = 75, message = "Last name cannot exceed 75 characters")
    private String lastName;

    @Size(max = 150, message = "Full name cannot exceed 150 characters")
    private String fullName;

    @NotBlank(message = "Email is required")
    @Email(message = "Invalid email format")
    @Size(max = 254, message = "Email cannot exceed 254 characters")
    private String email;

    @NotBlank(message = "Phone number is required")
    @Size(max = 20, message = "Phone number cannot exceed 20 characters")
    private String phoneNumber;

    @NotBlank(message = "Password is required")
    @Size(min = 12, max = 128, message = "Password must be between 12 and 128 characters")
    @ToString.Exclude
    private String password;

    @NotNull(message = "Role is required")
    private Role role;

    @Size(max = 50, message = "Roll number cannot exceed 50 characters")
    private String rollNumber;

    @Size(max = 100, message = "Branch cannot exceed 100 characters")
    private String branch;

    @DecimalMin(value = "0.0", message = "CGPA cannot be less than 0.0")
    @DecimalMax(value = "10.0", message = "CGPA cannot exceed 10.0")
    private Double cgpa;

    @Size(max = 4000, message = "Skills information cannot exceed 4000 characters")
    private String skills;

    @Size(max = 150, message = "Company name cannot exceed 150 characters")
    private String companyName;

    public void setFirstName(String firstName) {
        this.firstName = (firstName == null) ? null : firstName.trim();
    }

    public void setLastName(String lastName) {
        this.lastName = (lastName == null) ? null : lastName.trim();
    }

    public void setFullName(String fullName) {
        this.fullName = (fullName == null) ? null : fullName.trim();
    }

    public void setEmail(String email) {
        this.email = (email == null) ? null : email.trim().toLowerCase(Locale.ROOT);
    }

    public void setPhoneNumber(String phoneNumber) {
        this.phoneNumber = (phoneNumber == null) ? null : phoneNumber.trim();
    }

    public void setRollNumber(String rollNumber) {
        this.rollNumber = (rollNumber == null) ? null : rollNumber.trim().toUpperCase(Locale.ROOT);
    }

    public void setBranch(String branch) {
        this.branch = (branch == null) ? null : branch.trim().toUpperCase(Locale.ROOT);
    }

    public void setSkills(String skills) {
        this.skills = (skills == null) ? null : skills.trim();
    }

    public void setCompanyName(String companyName) {
        this.companyName = (companyName == null) ? null : companyName.trim();
    }
}