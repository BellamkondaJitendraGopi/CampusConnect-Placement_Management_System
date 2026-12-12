package com.jitendra.campusconnect.security;

import com.jitendra.campusconnect.entity.Admin;
import com.jitendra.campusconnect.entity.Recruiter;
import com.jitendra.campusconnect.entity.Role;
import com.jitendra.campusconnect.entity.Student;
import com.jitendra.campusconnect.entity.SuperAdmin;
import com.jitendra.campusconnect.repository.AdminRepository;
import com.jitendra.campusconnect.repository.RecruiterRepository;
import com.jitendra.campusconnect.repository.StudentRepository;
import com.jitendra.campusconnect.repository.SuperAdminRepository;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.web.filter.OncePerRequestFilter;

@RequiredArgsConstructor
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private static final String BEARER_PREFIX = "Bearer ";

    private final JwtUtil jwtUtil;
    private final SuperAdminRepository superAdminRepository;
    private final AdminRepository adminRepository;
    private final RecruiterRepository recruiterRepository;
    private final StudentRepository studentRepository;

    private record AccountState(String email, boolean blocked) {}

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String path = request.getServletPath();
        return path != null && path.startsWith("/api/auth/");
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain) throws ServletException, IOException {

        String rawAuthHeader = request.getHeader(HttpHeaders.AUTHORIZATION);

        if (rawAuthHeader == null) {
            filterChain.doFilter(request, response);
            return;
        }

        String authHeader = rawAuthHeader.trim();

        if (authHeader.length() <= BEARER_PREFIX.length()
                || !authHeader.regionMatches(
                        true,
                        0,
                        BEARER_PREFIX,
                        0,
                        BEARER_PREFIX.length())) {
            filterChain.doFilter(request, response);
            return;
        }

        if (SecurityContextHolder.getContext().getAuthentication() != null) {
            filterChain.doFilter(request, response);
            return;
        }

        String token = authHeader.substring(BEARER_PREFIX.length()).trim();

        if (token.isEmpty()) {
            SecurityContextHolder.clearContext();
            filterChain.doFilter(request, response);
            return;
        }

        Claims claims;

        try {
            claims = jwtUtil.extractAllClaims(token);
        } catch (JwtException | IllegalArgumentException ex) {
            SecurityContextHolder.clearContext();
            filterChain.doFilter(request, response);
            return;
        }

        if (claims == null
                || claims.getSubject() == null
                || claims.getSubject().isBlank()) {
            SecurityContextHolder.clearContext();
            filterChain.doFilter(request, response);
            return;
        }

        String email = claims.getSubject().trim().toLowerCase(Locale.ROOT);
        String rawRole = claims.get("role", String.class);

        Role role;
        try {
            role = Role.valueOf(rawRole.trim().toUpperCase(Locale.ROOT));
        } catch (RuntimeException ex) {
            SecurityContextHolder.clearContext();
            filterChain.doFilter(request, response);
            return;
        }

        Optional<AccountState> accountOpt = resolveAccount(role, email);

        if (accountOpt.isEmpty()) {
            writeErrorResponse(
                    response,
                    HttpServletResponse.SC_UNAUTHORIZED,
                    "User account no longer exists. Please log in again."
            );
            return;
        }

        AccountState account = accountOpt.get();

        if (account.blocked()) {
            writeErrorResponse(
                    response,
                    HttpServletResponse.SC_FORBIDDEN,
                    "Your account has been suspended. Please contact the administrator."
            );
            return;
        }

        String principalEmail = (account.email() != null && !account.email().isBlank())
                ? account.email()
                : email;

        UsernamePasswordAuthenticationToken authenticationToken =
                new UsernamePasswordAuthenticationToken(
                        principalEmail,
                        null,
                        List.of(new SimpleGrantedAuthority("ROLE_" + role.name()))
                );

        authenticationToken.setDetails(
                new WebAuthenticationDetailsSource().buildDetails(request)
        );

        SecurityContext context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(authenticationToken);
        SecurityContextHolder.setContext(context);

        filterChain.doFilter(request, response);
    }

    private Optional<AccountState> resolveAccount(Role role, String email) {
        return switch (role) {
            case SUPER_ADMIN -> superAdminRepository.findByEmailIgnoreCase(email)
                    .map((SuperAdmin sa) -> new AccountState(sa.getEmail(), false));
            case ADMIN -> adminRepository.findByEmailIgnoreCase(email)
                    .map((Admin admin) -> new AccountState(admin.getEmail(), admin.isBlocked()));
            case RECRUITER -> recruiterRepository.findByEmailIgnoreCase(email)
                    .map((Recruiter rec) -> new AccountState(rec.getEmail(), rec.isBlocked()));
            case STUDENT -> studentRepository.findByEmailIgnoreCase(email)
                    .map((Student stu) -> new AccountState(stu.getEmail(), stu.isBlocked()));
        };
    }

    private void writeErrorResponse(
            HttpServletResponse response,
            int status,
            String message) throws IOException {

        SecurityContextHolder.clearContext();

        response.setStatus(status);
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding("UTF-8");
        response.setHeader("Cache-Control", "no-store");
        response.setHeader("X-Content-Type-Options", "nosniff");

        response.getWriter().write(
                "{\"message\":\"" + escapeJson(message) + "\"}"
        );
    }

    private String escapeJson(String value) {
        if (value == null) {
            return "";
        }
        StringBuilder escaped = new StringBuilder(value.length());
        for (int i = 0; i < value.length(); i++) {
            char ch = value.charAt(i);
            switch (ch) {
                case '\\' -> escaped.append("\\\\");
                case '"' -> escaped.append("\\\"");
                case '\n' -> escaped.append("\\n");
                case '\r' -> escaped.append("\\r");
                case '\t' -> escaped.append("\\t");
                default -> {
                    if (ch < 0x20) {
                        escaped.append(String.format("\\u%04x", (int) ch));
                    } else {
                        escaped.append(ch);
                    }
                }
            }
        }
        return escaped.toString();
    }
}