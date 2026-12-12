package com.jitendra.campusconnect.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.ToString;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AuthResponse {

    @ToString.Exclude
    private String token;

    private Long id;
    private String fullName;
    private String email;
    private String phoneNumber;
    private String role;
}