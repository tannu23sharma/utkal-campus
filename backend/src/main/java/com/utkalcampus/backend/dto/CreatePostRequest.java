package com.utkalcampus.backend.dto;

import com.utkalcampus.backend.entity.PostCategory;
import com.utkalcampus.backend.entity.PostVisibility;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record CreatePostRequest(
    @NotBlank String title,
    @NotBlank String content,
    @NotNull PostCategory category,
    @NotNull PostVisibility visibility,
    boolean anonymous
){}