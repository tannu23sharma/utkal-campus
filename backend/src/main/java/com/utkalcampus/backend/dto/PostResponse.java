package com.utkalcampus.backend.dto;

import com.utkalcampus.backend.entity.AnnouncementTag;
import com.utkalcampus.backend.entity.LostFoundStatus;
import com.utkalcampus.backend.entity.PostCategory;
import com.utkalcampus.backend.entity.PostVisibility;

import java.time.LocalDateTime;

public record PostResponse (
    Long id,
    String publicId,
    String title,
    String content,
    PostCategory category,
    PostVisibility visibility,
    String department,
    String issuedBy,
    AnnouncementTag announcementTag,
    boolean anonymous,
    Long authorId,
    String authorUsername,
    String authorName,
    String authorAvatarUrl,
    LostFoundStatus lostFoundStatus,
    String imageUrl,
    long likeCount,
    long commentCount,
    boolean likedByCurrentUser,
    boolean isAuthor,
    LocalDateTime createdAt,
    String threadId,
    Integer threadPosition,
    long threadCount
){}
