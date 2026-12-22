package com.utkalcampus.backend.dto;

public record AuthResponse (
    String token,
    String email,
    String fullName,
    String role,
    boolean profileCompleted
){}
