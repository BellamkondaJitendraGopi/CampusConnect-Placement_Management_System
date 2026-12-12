package com.jitendra.campusconnect.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.jitendra.campusconnect.entity.JobDrive;

public interface JobDriveRepository extends JpaRepository<JobDrive, Long> {

    @EntityGraph(attributePaths = {"recruiter"})
    List<JobDrive> findByApprovedTrueOrderByCreatedAtDesc();

    @EntityGraph(attributePaths = {"recruiter"})
    List<JobDrive> findByRecruiterIdOrderByCreatedAtDesc(Long recruiterId);

    @EntityGraph(attributePaths = {"recruiter"})
    List<JobDrive> findAllByOrderByCreatedAtDesc();

    @EntityGraph(attributePaths = {"recruiter"})
    Optional<JobDrive> findWithRecruiterById(Long id);

    // Check whether a drive is approved.
    boolean existsByIdAndApprovedTrue(Long id);

    // Check whether a recruiter owns a particular drive.
    boolean existsByIdAndRecruiterId(Long id, Long recruiterId);

    List<JobDrive> findByRecruiterId(Long recruiterId);

    // Check whether a drive is approved or belongs to a recruiter.
    @Query("""
        SELECT COUNT(j) > 0
        FROM JobDrive j
        WHERE j.id = :driveId
        AND (
            j.approved = true
            OR j.recruiter.id = :recruiterId
        )
        """)
    boolean canRecruiterAccessDrive(
            @Param("driveId") Long driveId,
            @Param("recruiterId") Long recruiterId
    );
}