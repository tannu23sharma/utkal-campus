package com.utkalcampus.backend.repository;

import com.utkalcampus.backend.entity.Comment;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CommentRepository extends JpaRepository<Comment, Long> {
    long countByPostId(Long postId);
    List<Comment> findByPostIdOrderByCreatedAtAsc(Long postId);
    void deleteByPostId(Long postId);
    List<Comment> findByParentCommentId(Long parentCommentId);
    List<Comment> findByAuthorIdOrderByCreatedAtDesc(Long authorId);
}
