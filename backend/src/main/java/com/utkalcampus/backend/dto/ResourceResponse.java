package com.utkalcampus.backend.dto;

import com.utkalcampus.backend.entity.ResourceType;
import java.time.LocalDateTime;

public record ResourceResponse(
        Long id,
        String publicId,
        String title,
        ResourceType type,
        Long courseId,
        String courseName,
        String courseShortName,
        String courseSlug,
        Integer semester,
        String subjectName,
        String subjectSlug,
        String academicYear,
        String yearSlug,
        String fileUrl,
        String previewImageUrl,
        Integer pageCount,
        String originalFileName,
        String uploadedByName,
        boolean isUploader,
        LocalDateTime createdAt
) {
}
