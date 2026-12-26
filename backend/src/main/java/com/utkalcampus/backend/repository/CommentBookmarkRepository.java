package com.utkalcampus.backend.repository;

import com.utkalcampus.backend.entity.CommentBookmark;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.Optional;
import java.util.Set;

public interface CommentBookmarkRepository extends JpaRepository<CommentBookmark, Long> {
    Optional<CommentBookmark> findByCommentIdAndUserId(Long commentId, Long userId);
    boolean existsByCommentIdAndUserId(Long commentId, Long userId);
    long countByCommentId(Long commentId);
    void deleteByCommentId(Long commentId);

    @Query("SELECT b.comment.id FROM CommentBookmark b WHERE b.comment.id IN :commentIds AND b.user.id = :userId")
    Set<Long> findBookmarkedCommentIdsByUser(@Param("commentIds") Collection<Long> commentIds, @Param("userId") Long userId);
}
