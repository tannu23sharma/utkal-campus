package com.utkalcampus.backend.repository;

import com.utkalcampus.backend.entity.Post;
import com.utkalcampus.backend.entity.PostCategory;
import com.utkalcampus.backend.entity.PostVisibility;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;

public interface PostRepository extends JpaRepository<Post, Long> {

    @Query("""
        SELECT p FROM Post p
        WHERE p.visibility = :visibility
          AND p.hidden = false
          AND (:department IS NULL OR p.department = :department)
          AND (:category IS NULL OR p.category = :category)
          AND (cast(:since as timestamp) IS NULL OR p.createdAt >= :since)
          AND(
              :search IS NULL OR :search = ''
                  OR LOWER(p.title) LIKE LOWER(CONCAT('%', :search, '%'))
                   OR LOWER(p.content) LIKE LOWER(CONCAT('%', :search, '%'))
              )  
               
        ORDER BY p.pinned DESC, p.createdAt DESC
    """)
    List<Post> findFeedPosts(
            @Param("visibility") PostVisibility visibility,
            @Param("department") String department,
            @Param("category") PostCategory category,
            @Param("search") String search,
            @Param("since")LocalDateTime since
            );
    List<Post> findByAuthorIdOrderByCreatedAtDesc(Long authorId);
    java.util.Optional<Post> findByPublicId(String publicId);
    List<Post> findByHiddenTrue();
}
