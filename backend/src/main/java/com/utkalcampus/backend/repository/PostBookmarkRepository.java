package com.utkalcampus.backend.repository;

import com.utkalcampus.backend.entity.PostBookmark;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface PostBookmarkRepository extends JpaRepository<PostBookmark, Long> {
    Optional<PostBookmark> findByUserIdAndPostId(Long userId, Long postId);
    List<PostBookmark> findByUserIdOrderByIdDesc(Long userId);
}