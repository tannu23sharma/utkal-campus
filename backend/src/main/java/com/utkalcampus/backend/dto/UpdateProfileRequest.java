package com.utkalcampus.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record UpdateProfileRequest(
        @NotBlank String fullName,
        @Size(max = 160) String bio,
        @NotNull Long courseId,
        Integer startingYear,
        Integer passingOutYear
) {
}
