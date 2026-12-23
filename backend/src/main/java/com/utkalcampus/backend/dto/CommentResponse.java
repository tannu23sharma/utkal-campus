package com.utkalcampus.backend.dto;

import java.time.LocalDateTime;
import java.util.List;

public record CommentResponse(
        Long id,
        String publicId,
        String content,
        Long authorId,
        String authorUsername,
        String authorName,
        String authorAvatarUrl,
        String replyToName,
        Long parentCommentId,
        boolean isAuthor,
        long likeCount,
        boolean likedByCurrentUser,
        long bookmarkCount,
        boolean bookmarkedByCurrentUser,
        List<CommentResponse> replies,
        List<MediaAttachment> media,
        LocalDateTime createdAt
) {
}
