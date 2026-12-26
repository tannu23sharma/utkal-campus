package com.utkalcampus.backend.repository;

import com.utkalcampus.backend.entity.AnnouncementTag;
import com.utkalcampus.backend.entity.Post;
import com.utkalcampus.backend.entity.PostCategory;
import com.utkalcampus.backend.entity.PostVisibility;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;

public interface PostRepository extends JpaRepository<Post, Long> {

    @Query("""
        SELECT p FROM Post p
        JOIN FETCH p.author
        WHERE p.visibility = :visibility
          AND (:department IS NULL OR p.department = :department)
          AND (:category IS NULL OR p.category = :category)
          AND (:tag IS NULL OR p.announcementTag = :tag OR (:tag = com.utkalcampus.backend.entity.AnnouncementTag.GENERAL AND p.announcementTag IS NULL))
          AND (p.threadPosition IS NULL OR p.threadPosition = 0)
          AND (cast(:since as timestamp) IS NULL OR p.createdAt >= :since)
          AND(
              :search IS NULL OR :search = ''
                  OR LOWER(p.title) LIKE LOWER(CONCAT('%', :search, '%'))
                   OR LOWER(p.content) LIKE LOWER(CONCAT('%', :search, '%'))
              )
        ORDER BY p.createdAt DESC
    """)
    List<Post> findFeedPosts(
            @Param("visibility") PostVisibility visibility,
            @Param("department") String department,
            @Param("category") PostCategory category,
            @Param("tag") AnnouncementTag tag,
            @Param("search") String search,
            @Param("since") LocalDateTime since
    );

    @Query("SELECT p FROM Post p JOIN FETCH p.author WHERE p.author.id = :authorId ORDER BY p.createdAt DESC")
    List<Post> findByAuthorIdOrderByCreatedAtDesc(@Param("authorId") Long authorId);

    java.util.Optional<Post> findByPublicId(String publicId);

    @Query("SELECT p FROM Post p JOIN FETCH p.author WHERE p.threadId = :threadId ORDER BY p.threadPosition ASC, p.createdAt ASC")
    List<Post> findByThreadIdOrderByThreadPositionAscCreatedAtAsc(@Param("threadId") String threadId);

    long countByThreadId(String threadId);

    @Query("SELECT p.threadId, COUNT(p) FROM Post p WHERE p.threadId IN :threadIds GROUP BY p.threadId")
    List<Object[]> countByThreadIds(@Param("threadIds") Collection<String> threadIds);
}
