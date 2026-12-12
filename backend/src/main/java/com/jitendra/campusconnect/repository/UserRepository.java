package com.jitendra.campusconnect.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.jitendra.campusconnect.entity.Role;
import com.jitendra.campusconnect.entity.User;

public interface UserRepository extends JpaRepository<User, Long> {

    Optional<User> findByEmail(String email);

    Optional<User> findByEmailIgnoreCase(String email);

    boolean existsByEmail(String email);

    boolean existsByPhoneNumber(String phoneNumber);

    boolean existsByRollNumberIgnoreCase(String rollNumber);

    List<User> findByRole(Role role);

    List<User> findByProfileChangeStatus(String profileChangeStatus);

    @Query("""
            SELECT DISTINCT u.companyName
            FROM User u
            WHERE u.companyName IS NOT NULL
            AND TRIM(u.companyName) <> ''
            AND LOCATE(LOWER(:prefix), LOWER(u.companyName)) = 1
            ORDER BY u.companyName ASC
            """)
    List<String> findDistinctCompanyNamesByPrefix(
            @Param("prefix") String prefix
    );

    // Retrieve users filtered by role, ordered from newest to oldest.
    @Query("""
            SELECT u
            FROM User u
            WHERE u.role = :role
            ORDER BY u.createdAt DESC
            """)
    List<User> findUsersByRoleOrdered(
            @Param("role") Role role
    );
}