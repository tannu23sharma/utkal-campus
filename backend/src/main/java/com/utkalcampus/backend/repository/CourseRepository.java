package com.utkalcampus.backend.repository;

import com.utkalcampus.backend.entity.Course;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CourseRepository extends JpaRepository<Course, Long> {
    @EntityGraph(attributePaths = "department")
    List<Course> findByDepartmentIdAndIsActiveTrueOrderByIdAsc(Long departmentId);

    @EntityGraph(attributePaths = "department")
    List<Course> findByIsActiveTrueOrderByDepartmentIdAscIdAsc();

    @EntityGraph(attributePaths = "department")
    Optional<Course> findByIdAndIsActiveTrue(Long id);
}
