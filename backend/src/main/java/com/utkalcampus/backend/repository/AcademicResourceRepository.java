package com.utkalcampus.backend.repository;

import com.utkalcampus.backend.entity.AcademicResource;
import com.utkalcampus.backend.entity.ResourceType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface AcademicResourceRepository extends JpaRepository<AcademicResource, Long> {
    @Query("SELECT r FROM AcademicResource r JOIN FETCH r.course JOIN FETCH r.uploadedBy WHERE r.publicId = :publicId")
    Optional<AcademicResource> findByPublicId(@Param("publicId") String publicId);

    @Query("SELECT r FROM AcademicResource r JOIN FETCH r.course JOIN FETCH r.uploadedBy WHERE r.id = :id")
    Optional<AcademicResource> findByIdWithDetails(@Param("id") Long id);
    @Query("""
        SELECT r FROM AcademicResource r
        JOIN FETCH r.course
        JOIN FETCH r.uploadedBy
        WHERE r.courseShortSlug = :courseSlug
        AND r.yearSlug = :yearSlug
        AND r.subjectSlug = :subjectSlug
        AND r.publicId = :publicId
    """)
    Optional<AcademicResource> findByHierarchyAndPublicId(
            @Param("courseSlug") String courseSlug,
            @Param("yearSlug") String yearSlug,
            @Param("subjectSlug") String subjectSlug,
            @Param("publicId") String publicId
    );

    @Query("""
        SELECT r FROM AcademicResource r
        JOIN FETCH r.course
        JOIN FETCH r.uploadedBy
        WHERE (:courseId IS NULL OR r.course.id = :courseId)
        AND (:courseSlug IS NULL OR r.courseShortSlug = :courseSlug)
        AND (:yearSlug IS NULL OR r.yearSlug = :yearSlug)
        AND (:subjectSlug IS NULL OR r.subjectSlug = :subjectSlug)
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
            @Param("courseId") Long courseId,
            @Param("courseSlug") String courseSlug,
            @Param("yearSlug") String yearSlug,
            @Param("subjectSlug") String subjectSlug,
            @Param("type") ResourceType type,
            @Param("semester") Integer semester,
            @Param("search") String search
    );

    @Query("SELECT r FROM AcademicResource r JOIN FETCH r.course WHERE r.uploadedBy.id = :uploadedById ORDER BY r.createdAt DESC")
    List<AcademicResource> findByUploadedByIdOrderByCreatedAtDesc(@Param("uploadedById") Long uploadedById);
}
