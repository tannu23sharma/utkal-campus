package com.utkalcampus.backend.dto;

public record MediaAttachment(
        String url,
        String type,
        String mimeType,
        long size
) {
}
