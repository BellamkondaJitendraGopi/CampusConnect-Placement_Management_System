package com.jitendra.campusconnect.repository;

import com.jitendra.campusconnect.entity.Recruiter;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface RecruiterRepository extends JpaRepository<Recruiter, Long> {

    Optional<Recruiter> findByEmail(String email);

    Optional<Recruiter> findByEmailIgnoreCase(String email);

    boolean existsByEmailIgnoreCase(String email);

    boolean existsByPhoneNumber(String phoneNumber);

    List<Recruiter> findAllByOrderByCreatedAtDesc();

    @Query("""
            SELECT DISTINCT r.companyName
            FROM Recruiter r
            WHERE r.companyName IS NOT NULL
            AND TRIM(r.companyName) <> ''
            AND LOCATE(LOWER(:prefix), LOWER(r.companyName)) = 1
            ORDER BY r.companyName ASC
            """)
    List<String> findDistinctCompanyNamesByPrefix(@Param("prefix") String prefix);
}