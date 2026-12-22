package com.utkalcampus.backend.dto;

import java.time.LocalDateTime;

public record NotificationResponse(
        Long id,
        String message,
        Long postId,
        boolean isRead,
        LocalDateTime createdAt
) {}
