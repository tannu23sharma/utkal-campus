package com.utkalcampus.backend.dto;

public record AuthResponse (
    Long id,
    String username,
    String token,
    String email,
    String fullName,
    String role,
    boolean profileCompleted,
    String profilePictureUrl
){}
