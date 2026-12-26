package com.utkalcampus.backend.repository;

import com.utkalcampus.backend.entity.Department;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface DepartmentRepository extends JpaRepository<Department, Long> {
    List<Department> findByIsActiveTrueOrderByIdAsc();
    Optional<Department> findByIdAndIsActiveTrue(Long id);
    Optional<Department> findByNameIgnoreCaseAndIsActiveTrue(String name);
}
