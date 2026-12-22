package com.utkalcampus.backend.repository;

import com.utkalcampus.backend.entity.AcademicResource;
import com.utkalcampus.backend.entity.ResourceType;
import jakarta.validation.constraints.Pattern;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface AcademicResourceRepository extends JpaRepository<AcademicResource, Long> {
    @Query("""
        SELECT r FROM AcademicResource r
        WHERE (:department IS NULL OR :department = '' OR r.department = :department)
        AND (:type IS NULL OR r.type = :type)
        AND (:semester IS NULL OR r.semester = :semester)
        AND (
               :search IS NULL OR :search = ''
               OR LOWER(r.title) LIKE LOWER(CONCAT('%', :search, '%'))
               OR LOWER(r.subjectName) LIKE LOWER(CONCAT('%', :search, '%'))
        )
        ORDER BY
        CASE
              WHEN :search IS NOT NULL AND :search <> '' AND LOWER(r.title) LIKE LOWER(CONCAT(:search, '%')) THEN 0
              WHEN :search IS NOT NULL AND :search <> '' AND LOWER(r.title) LIKE LOWER(CONCAT('%', :search, '%')) THEN 1
              ELSE 2
        END,
        r.createdAt DESC
""")
    List<AcademicResource> findFilteredResources(
            @Param("department") String department,
            @Param("type")ResourceType type,
            @Param("semester") Integer semester,
            @Param("search") String search
    );
    List<AcademicResource> findByUploadedByIdOrderByCreatedAtDesc(Long uploadedById);
}
