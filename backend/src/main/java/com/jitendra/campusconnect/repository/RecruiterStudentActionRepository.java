package com.jitendra.campusconnect.repository;

import com.jitendra.campusconnect.entity.Recruiter;
import com.jitendra.campusconnect.entity.RecruiterStudentAction;
import com.jitendra.campusconnect.entity.Student;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface RecruiterStudentActionRepository extends JpaRepository<RecruiterStudentAction, Long> {

    Optional<RecruiterStudentAction> findByRecruiterAndStudent(Recruiter recruiter, Student student);

    @EntityGraph(attributePaths = {"student"})
    List<RecruiterStudentAction> findByRecruiter(Recruiter recruiter);

    @EntityGraph(attributePaths = {"recruiter"})
    List<RecruiterStudentAction> findByStudentAndBlockedTrue(Student student);

    boolean existsByRecruiterIdAndStudentIdAndBlockedTrue(Long recruiterId, Long studentId);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("DELETE FROM RecruiterStudentAction rsa WHERE rsa.student.id = :studentId")
    void deleteByStudentId(@Param("studentId") Long studentId);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("DELETE FROM RecruiterStudentAction rsa WHERE rsa.recruiter.id = :recruiterId")
    void deleteByRecruiterId(@Param("recruiterId") Long recruiterId);
}