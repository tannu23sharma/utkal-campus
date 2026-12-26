package com.utkalcampus.backend.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;

@Entity
@Table(
    name = "posts",
    indexes = {
        @Index(name = "idx_posts_visibility_category", columnList = "visibility, category"),
        @Index(name = "idx_posts_created_at", columnList = "created_at"),
        @Index(name = "idx_posts_thread_id", columnList = "thread_id"),
        @Index(name = "idx_posts_author_created", columnList = "author_id, created_at")
    }
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Post {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(unique = true, updatable = false)
    private String publicId;

    @PrePersist
    private void ensurePublicId() {
        if (this.publicId == null) {
            this.publicId = java.util.UUID.randomUUID().toString().replace("-", "").substring(0, 12);
        }
    }

    @Column(nullable = false)
    private String title;

    @Column(nullable = false, columnDefinition = "Text")
    private String content;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private PostCategory category;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private PostVisibility visibility;

    private String department;

    private String issuedBy;

    @Enumerated(EnumType.STRING)
    private AnnouncementTag announcementTag;

    @Column(nullable = false)
    private boolean anonymous;

    @Enumerated(EnumType.STRING)
    private LostFoundStatus lostFoundStatus;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "author_id", nullable = false)
    private User author;

    @CreationTimestamp
    private LocalDateTime createdAt;

    private String imageUrl;

    @Column(name = "thread_id", length = 24)
    private String threadId;

    @Column(name = "parent_post_id")
    private Long parentPostId;

    @Column(name = "thread_position")
    private Integer threadPosition;
}
