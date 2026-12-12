package com.jitendra.campusconnect.repository;

import com.jitendra.campusconnect.entity.Student;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface StudentRepository extends JpaRepository<Student, Long> {

    Optional<Student> findByEmail(String email);

    Optional<Student> findByEmailIgnoreCase(String email);

    boolean existsByEmailIgnoreCase(String email);

    boolean existsByPhoneNumber(String phoneNumber);

    boolean existsByRollNumberIgnoreCase(String rollNumber);

    List<Student> findByProfileChangeStatus(String profileChangeStatus);

    List<Student> findAllByOrderByCreatedAtDesc();
}