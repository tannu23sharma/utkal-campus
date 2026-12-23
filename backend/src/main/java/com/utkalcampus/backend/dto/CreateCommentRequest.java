package com.utkalcampus.backend.dto;

import java.util.List;

public record CreateCommentRequest(
        String content,
        Long parentCommentId,
        List<MediaAttachment> media
) {
}
