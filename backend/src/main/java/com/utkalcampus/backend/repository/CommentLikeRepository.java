package com.utkalcampus.backend.repository;

import com.utkalcampus.backend.entity.CommentLike;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.Set;

public interface CommentLikeRepository extends JpaRepository<CommentLike, Long> {
    Optional<CommentLike> findByCommentIdAndUserId(Long commentId, Long userId);
    boolean existsByCommentIdAndUserId(Long commentId, Long userId);
    long countByCommentId(Long commentId);
    void deleteByCommentId(Long commentId);

    @Query("SELECT l.comment.id, COUNT(l) FROM CommentLike l WHERE l.comment.id IN :commentIds GROUP BY l.comment.id")
    List<Object[]> countLikesByCommentIds(@Param("commentIds") Collection<Long> commentIds);

    @Query("SELECT l.comment.id FROM CommentLike l WHERE l.comment.id IN :commentIds AND l.user.id = :userId")
    Set<Long> findLikedCommentIdsByUser(@Param("commentIds") Collection<Long> commentIds, @Param("userId") Long userId);
}
