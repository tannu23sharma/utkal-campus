package com.utkalcampus.backend.repository;

import com.utkalcampus.backend.entity.CommentBookmark;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface CommentBookmarkRepository extends JpaRepository<CommentBookmark, Long> {
    Optional<CommentBookmark> findByCommentIdAndUserId(Long commentId, Long userId);
    boolean existsByCommentIdAndUserId(Long commentId, Long userId);
    long countByCommentId(Long commentId);
    void deleteByCommentId(Long commentId);
}
