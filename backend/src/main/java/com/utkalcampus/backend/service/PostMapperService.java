package com.utkalcampus.backend.service;

import com.google.gson.Gson;
import com.google.gson.reflect.TypeToken;
import com.utkalcampus.backend.dto.CommentResponse;
import com.utkalcampus.backend.dto.MediaAttachment;
import com.utkalcampus.backend.dto.PostResponse;
import com.utkalcampus.backend.entity.AnnouncementTag;
import com.utkalcampus.backend.entity.Comment;
import com.utkalcampus.backend.entity.Post;
import com.utkalcampus.backend.entity.PostCategory;
import com.utkalcampus.backend.entity.User;
import com.utkalcampus.backend.repository.CommentBookmarkRepository;
import com.utkalcampus.backend.repository.CommentLikeRepository;
import com.utkalcampus.backend.repository.CommentRepository;
import com.utkalcampus.backend.repository.PostLikeRepository;
import com.utkalcampus.backend.repository.PostRepository;
import org.springframework.stereotype.Service;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class PostMapperService {

    private static final Gson MEDIA_GSON = new Gson();

    private final PostRepository postRepository;
    private final PostLikeRepository postLikeRepository;
    private final CommentRepository commentRepository;
    private final CommentLikeRepository commentLikeRepository;
    private final CommentBookmarkRepository commentBookmarkRepository;

    public PostMapperService(
            PostRepository postRepository,
            PostLikeRepository postLikeRepository,
            CommentRepository commentRepository,
            CommentLikeRepository commentLikeRepository,
            CommentBookmarkRepository commentBookmarkRepository
    ) {
        this.postRepository = postRepository;
        this.postLikeRepository = postLikeRepository;
        this.commentRepository = commentRepository;
        this.commentLikeRepository = commentLikeRepository;
        this.commentBookmarkRepository = commentBookmarkRepository;
    }

    public PostResponse toPostResponse(Post post, User currentUser) {
        return toPostResponses(List.of(post), currentUser).get(0);
    }

    /**
     * Batch-maps posts into DTOs using grouped count/membership queries (O(1) SQL queries per feed).
     */
    public List<PostResponse> toPostResponses(List<Post> posts, User currentUser) {
        if (posts == null || posts.isEmpty()) return List.of();

        List<Long> postIds = posts.stream().map(Post::getId).toList();
        Map<Long, Long> likeCounts = toCountMap(postLikeRepository.countLikesByPostIds(postIds));
        Map<Long, Long> commentCounts = toCountMap(commentRepository.countCommentsByPostIds(postIds));
        Set<Long> likedIds = currentUser != null
                ? postLikeRepository.findLikedPostIdsByUser(postIds, currentUser.getId())
                : Set.of();

        Set<String> threadIds = posts.stream()
                .map(Post::getThreadId)
                .filter(id -> id != null && !id.isBlank())
                .collect(Collectors.toSet());
        Map<String, Long> threadCounts = new HashMap<>();
        if (!threadIds.isEmpty()) {
            for (Object[] row : postRepository.countByThreadIds(threadIds)) {
                threadCounts.put((String) row[0], ((Number) row[1]).longValue());
            }
        }

        return posts.stream().map(post -> {
            long likes = likeCounts.getOrDefault(post.getId(), 0L);
            long comments = commentCounts.getOrDefault(post.getId(), 0L);
            boolean likedByMe = likedIds.contains(post.getId());
            boolean isAuthor = currentUser != null && post.getAuthor().getId().equals(currentUser.getId());
            AnnouncementTag resolvedTag = post.getAnnouncementTag() != null
                    ? post.getAnnouncementTag()
                    : (post.getCategory() == PostCategory.ANNOUNCEMENT ? AnnouncementTag.GENERAL : null);
            long threadCount = (post.getThreadId() != null && !post.getThreadId().isBlank())
                    ? threadCounts.getOrDefault(post.getThreadId(), 1L)
                    : 1L;

            return new PostResponse(
                    post.getId(),
                    post.getPublicId(),
                    post.getTitle(),
                    post.getContent(),
                    post.getCategory(),
                    post.getVisibility(),
                    post.getDepartment(),
                    post.getIssuedBy(),
                    resolvedTag,
                    false,
                    post.getAuthor().getId(),
                    post.getAuthor().getUsername(),
                    post.getAuthor().getFullName(),
                    post.getAuthor().getProfilePictureUrl(),
                    post.getLostFoundStatus(),
                    post.getImageUrl(),
                    likes,
                    comments,
                    likedByMe,
                    isAuthor,
                    post.getCreatedAt(),
                    post.getThreadId(),
                    post.getThreadPosition(),
                    threadCount
            );
        }).toList();
    }

    /**
     * Batch-maps a post's flat comment list into nested 2-level CommentResponse DTOs without N+1 queries.
     */
    public List<CommentResponse> toCommentTree(List<Comment> allComments, User currentUser) {
        if (allComments == null || allComments.isEmpty()) return List.of();

        List<Long> commentIds = allComments.stream().map(Comment::getId).toList();
        Map<Long, Long> likeCounts = toCountMap(commentLikeRepository.countLikesByCommentIds(commentIds));
        Set<Long> likedIds = currentUser != null
                ? commentLikeRepository.findLikedCommentIdsByUser(commentIds, currentUser.getId())
                : Set.of();
        Set<Long> bookmarkedIds = currentUser != null
                ? commentBookmarkRepository.findBookmarkedCommentIdsByUser(commentIds, currentUser.getId())
                : Set.of();

        Map<Long, List<Comment>> repliesByParentId = allComments.stream()
                .filter(c -> c.getParentComment() != null)
                .collect(Collectors.groupingBy(c -> c.getParentComment().getId()));

        return allComments.stream()
                .filter(c -> c.getParentComment() == null)
                .map(parent -> {
                    List<CommentResponse> childDtos = repliesByParentId
                            .getOrDefault(parent.getId(), List.of())
                            .stream()
                            .map(reply -> mapComment(reply, List.of(), currentUser, likeCounts, likedIds, bookmarkedIds))
                            .toList();
                    return mapComment(parent, childDtos, currentUser, likeCounts, likedIds, bookmarkedIds);
                })
                .toList();
    }

    private CommentResponse mapComment(
            Comment c,
            List<CommentResponse> replies,
            User currentUser,
            Map<Long, Long> likeCounts,
            Set<Long> likedIds,
            Set<Long> bookmarkedIds
    ) {
        boolean isAuthor = currentUser != null && c.getAuthor().getId().equals(currentUser.getId());
        List<MediaAttachment> media = List.of();
        if (c.getMediaJson() != null && !c.getMediaJson().isBlank()) {
            try {
                media = MEDIA_GSON.fromJson(c.getMediaJson(), new TypeToken<List<MediaAttachment>>() {}.getType());
            } catch (Exception ignored) {
                media = List.of();
            }
        }
        long likeCount = likeCounts.getOrDefault(c.getId(), 0L);
        boolean likedByCurrentUser = likedIds.contains(c.getId());
        boolean bookmarkedByCurrentUser = bookmarkedIds.contains(c.getId());
        return new CommentResponse(
                c.getId(),
                c.getPublicId(),
                c.getContent(),
                c.getAuthor().getId(),
                c.getAuthor().getUsername(),
                c.getAuthor().getFullName(),
                c.getAuthor().getProfilePictureUrl(),
                c.getReplyToName(),
                c.getParentComment() != null ? c.getParentComment().getId() : null,
                isAuthor,
                likeCount,
                likedByCurrentUser,
                0L,
                bookmarkedByCurrentUser,
                replies,
                media,
                c.getCreatedAt()
        );
    }

    private static Map<Long, Long> toCountMap(List<Object[]> rows) {
        Map<Long, Long> map = new HashMap<>();
        if (rows == null) return map;
        for (Object[] row : rows) {
            map.put(((Number) row[0]).longValue(), ((Number) row[1]).longValue());
        }
        return map;
    }
}
