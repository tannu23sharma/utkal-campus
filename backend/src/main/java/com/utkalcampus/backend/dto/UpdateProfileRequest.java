package com.utkalcampus.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record UpdateProfileRequest (
  @NotBlank String fullName,
  @NotBlank String department,
  @NotNull Integer semester
){
}
