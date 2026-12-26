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
        @Index(name = "idx_posts_created_at", columnList = "created_at")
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

    private String announcementType;

    @Column(nullable = false, columnDefinition = "boolean default false")
    private boolean pinned;

    @Column(nullable = false, columnDefinition = "boolean default false")
    private boolean hidden;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private PostCategory category;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private PostVisibility visibility;

    private String department;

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
}
