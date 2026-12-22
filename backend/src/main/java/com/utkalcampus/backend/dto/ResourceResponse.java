package com.utkalcampus.backend.dto;

import com.utkalcampus.backend.entity.ResourceType;
import java.time.LocalDateTime;

public record ResourceResponse(
        Long id,
        String title,
        ResourceType type,
        String department,
        Integer semester,
        String subjectName,
        String academicYear,
        String fileUrl,
        String originalFileName,
        String uploadedByName,
        boolean isUploader,
        LocalDateTime createdAt
) {
}
