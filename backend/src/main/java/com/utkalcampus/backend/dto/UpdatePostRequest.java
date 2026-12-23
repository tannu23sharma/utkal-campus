package com.utkalcampus.backend.dto;

import jakarta.validation.constraints.NotBlank;

public record UpdatePostRequest(
        @NotBlank String title,
        @NotBlank String content,
        boolean removeAttachment
) {
}
