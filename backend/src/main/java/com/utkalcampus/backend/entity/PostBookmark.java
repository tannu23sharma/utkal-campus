package com.utkalcampus.backend.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "post_bookmarks", uniqueConstraints = @UniqueConstraint(columnNames = {"userId", "postId"}))
@Getter @Setter @NoArgsConstructor @AllArgsConstructor
public class PostBookmark {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private Long userId;
    private Long postId;
}