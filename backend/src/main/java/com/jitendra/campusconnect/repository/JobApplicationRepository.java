package com.jitendra.campusconnect.repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.jitendra.campusconnect.entity.JobApplication;

public interface JobApplicationRepository extends JpaRepository<JobApplication, Long> {

    boolean existsByStudentIdAndDriveId(Long studentId, Long driveId);

    boolean existsByDriveId(Long driveId);

    @EntityGraph(attributePaths = {"student", "drive"})
    List<JobApplication> findByStudentIdOrderByAppliedAtDesc(Long studentId);

    @EntityGraph(attributePaths = {"student", "drive"})
    List<JobApplication> findByDriveIdOrderByAppliedAtDesc(Long driveId);

    @EntityGraph(attributePaths = {"student", "drive", "drive.recruiter"})
    Optional<JobApplication> findWithDetailsById(Long id);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("DELETE FROM JobApplication ja WHERE ja.drive.id = :driveId")
    void deleteByDriveId(@Param("driveId") Long driveId);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("DELETE FROM JobApplication ja WHERE ja.drive.id IN :driveIds")
    void deleteByDriveIdIn(@Param("driveIds") Collection<Long> driveIds);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("DELETE FROM JobApplication ja WHERE ja.student.id = :studentId")
    void deleteByStudentId(@Param("studentId") Long studentId);
}