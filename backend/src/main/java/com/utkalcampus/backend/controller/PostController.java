package com.utkalcampus.backend.controller;

import org.springframework.transaction.annotation.Transactional;
import com.utkalcampus.backend.dto.*;
import com.utkalcampus.backend.entity.*;
import com.utkalcampus.backend.repository.*;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.MediaType;
import org.springframework.web.multipart.MultipartFile;
import java.io.IOException;
import java.nio.file.*;
import java.util.UUID;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/posts")
public class PostController {

    private final NotificationRepository notificationRepository;
    private final PostRepository postRepository;
    private final PostLikeRepository postLikeRepository;
    private final CommentRepository commentRepository;
    private final UserRepository userRepository;

    public PostController(
            PostRepository postRepository,
            PostLikeRepository postLikeRepository,
            CommentRepository commentRepository,
            UserRepository userRepository,
            NotificationRepository notificationRepository
    ) {
        this.postRepository = postRepository;
        this.postLikeRepository = postLikeRepository;
        this.commentRepository = commentRepository;
        this.userRepository = userRepository;
        this.notificationRepository = notificationRepository;
    }

    private User getCurrentUser(Authentication auth) {
        return userRepository.findByEmail(auth.getName())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not found"));
    }

    // 1. Create a Post
    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<PostResponse> createPost(
            @RequestParam("title") String title,
            @RequestParam("content") String content,
            @RequestParam("category") PostCategory category,
            @RequestParam("visibility") PostVisibility visibility,
            @RequestParam(value = "anonymous", defaultValue = "false") boolean anonymous,
            @RequestPart(value = "image", required = false) MultipartFile image,
            Authentication auth
    ) throws IOException {
        User currentUser = getCurrentUser(auth);

        String targetDepartment = null;
        if (visibility == PostVisibility.DEPARTMENT) {
            if (currentUser.getDepartment() == null || currentUser.getDepartment().isBlank()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Your profile has no department set");
            }
            targetDepartment = currentUser.getDepartment();
        }

        String savedImageUrl = null;
        if (image != null && !image.isEmpty()) {
            String contentType = image.getContentType();
            Files.createDirectories(Paths.get("uploads"));
            String ext = "";
            String originalName = image.getOriginalFilename();
            if (originalName != null && originalName.contains(".")) {
                ext = originalName.substring(originalName.lastIndexOf("."));
            }
            String fileName = UUID.randomUUID() + ext;
            Files.copy(image.getInputStream(), Paths.get("uploads").resolve(fileName), StandardCopyOption.REPLACE_EXISTING);
            savedImageUrl = "http://localhost:8080/uploads/" + fileName;
        }

        LostFoundStatus initialStatus = (category == PostCategory.LOST_AND_FOUND)
                ? LostFoundStatus.PENDING
                : null;

        Post post = Post.builder()
                .title(title.trim())
                .content(content.trim())
                .category(category)
                .visibility(visibility)
                .department(targetDepartment)
                .anonymous(anonymous)
                .lostFoundStatus(initialStatus)
                .imageUrl(savedImageUrl)
                .author(currentUser)
                .build();

        Post saved = postRepository.save(post);
        return ResponseEntity.status(HttpStatus.CREATED).body(toPostResponse(saved, currentUser));
    }

    // 2. Get Feed (Global or Department, optionally filtered by Category tab)
    @GetMapping
    public List<PostResponse> getFeed(
            @RequestParam(defaultValue = "GLOBAL") PostVisibility visibility,
            @RequestParam(required = false) PostCategory category,
            @RequestParam(required = false) String search,
            @RequestParam(defaultValue = "ALL") String timeframe,
            Authentication auth
    ) {
        User currentUser = getCurrentUser(auth);
        String deptFilter = (visibility == PostVisibility.DEPARTMENT) ? currentUser.getDepartment() : null;
        String trimmedSearch = (search != null) ? search.trim() : null;
        java.time.LocalDateTime since = switch (timeframe.toUpperCase()) {
            case "WEEK" -> java.time.LocalDateTime.now().minusWeeks(1);
            case "MONTH" -> java.time.LocalDateTime.now().minusMonths(1);
            default -> null;
        };
        return postRepository.findFeedPosts(visibility, deptFilter, category, trimmedSearch, since)
                .stream()
                .map(post -> toPostResponse(post, currentUser))
                .toList();
    }

    private void notifyUser(User recipient, User actor, String actionText, Post post) {
        if (recipient == null || actor == null || recipient.getId().equals(actor.getId())) {
            return; // Never notify yourself
        }
        String msg = actor.getFullName() + actionText + "\"" + post.getTitle() + "\"";
        if (msg.length() > 250) {
            msg = msg.substring(0, 247) + "...";
        }
        notificationRepository.save(Notification.builder()
                .recipient(recipient)
                .message(msg)
                .postId(post.getId())
                .build());
    }
    // 3. Toggle Like on a Post
    @PostMapping("/{postId}/like")
    @Transactional
    public Map<String, Object> toggleLike(@PathVariable Long postId, Authentication auth) {
        User currentUser = getCurrentUser(auth);
        Post post = postRepository.findById(postId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Post not found"));

        var existingLike = postLikeRepository.findByPostIdAndUserId(postId, currentUser.getId());
        boolean liked;
        if (existingLike.isPresent()) {
            postLikeRepository.delete(existingLike.get());
            liked = false;
        } else {
            postLikeRepository.save(PostLike.builder().post(post).user(currentUser).build());
            liked = true;
            notifyUser(post.getAuthor(), currentUser, " liked your post ", post);
        }

        long count = postLikeRepository.countByPostId(postId);
        return Map.of("liked", liked, "likeCount", count);
    }

    // 3b. Notify Post Author on Bookmark
    @PostMapping("/{postId}/bookmark")
    @Transactional
    public Map<String, String> notifyBookmark(@PathVariable Long postId, Authentication auth) {
        User currentUser = getCurrentUser(auth);
        Post post = postRepository.findById(postId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Post not found"));

        notifyUser(post.getAuthor(), currentUser, " bookmarked your post ", post);
        return Map.of("status", "ok");
    }

    // 4. Get Replies/Comments for a Post
    @GetMapping("/{postId}/comments")
    public List<CommentResponse> getComments(Authentication auth, @PathVariable Long postId) {
        List<Comment> allComments = commentRepository.findByPostIdOrderByCreatedAtAsc(postId);
        User currentUser = getCurrentUser(auth);
        var repliesByParentId = allComments.stream()
                .filter(c -> c.getParentComment() != null)
                .collect(java.util.stream.Collectors.groupingBy(c -> c.getParentComment().getId()));

        return allComments.stream()
                .filter(c -> c.getParentComment() == null)
                .map(parent -> {
                    List<CommentResponse> childDtos = repliesByParentId
                            .getOrDefault(parent.getId(), List.of())
                            .stream()
                            .map(reply -> toCommentResponse(reply, List.of(), currentUser))
                            .toList();
                    return toCommentResponse(parent, childDtos, currentUser);
                })
                .toList();
    }

    // 5. Add a Reply/Comment to a Post
    @PostMapping("/{postId}/comments")
    @Transactional
    public ResponseEntity<CommentResponse> addComment(
            @PathVariable Long postId,
            @Valid @RequestBody CreateCommentRequest req,
            Authentication auth
    ) {
        User currentUser = getCurrentUser(auth);
        Post post = postRepository.findById(postId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Post not found"));

        Comment parentComment = null;
        String replyToName = null;
        Long notifyRecipientId = null;

        if (req.parentCommentId() != null) {
            Comment target = commentRepository.findById(req.parentCommentId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Parent comment not found"));
            if (!target.getPost().getId().equals(postId)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Comment does not belong to this post");
            }
            replyToName = target.getAuthor().getFullName();
            notifyRecipientId = target.getAuthor().getId();
            parentComment = (target.getParentComment() != null) ? target.getParentComment() : target;
        } else {
            notifyRecipientId = post.getAuthor().getId();
        }

        Comment comment = Comment.builder()
                .content(req.content().trim())
                .replyToName(replyToName)
                .post(post)
                .parentComment(parentComment)
                .author(currentUser)
                .build();

        Comment saved = commentRepository.save(comment);

        if (notifyRecipientId != null && !notifyRecipientId.equals(currentUser.getId())) {
            final String finalReplyToName = replyToName;
            userRepository.findById(notifyRecipientId).ifPresent(recipient -> {
                String action = (finalReplyToName != null)
                        ? " replied to your comment on \""
                        : " commented on your post \"";
                String msg = currentUser.getFullName() + action + post.getTitle() + "\"";
                if (msg.length() > 250) {
                    msg = msg.substring(0, 247) + "...";
                }
                notificationRepository.save(Notification.builder()
                        .recipient(recipient)
                        .message(msg)
                        .postId(post.getId())
                        .build());
            });
        }

        return ResponseEntity.status(HttpStatus.CREATED).body(toCommentResponse(saved, List.of(), currentUser));
    }

    private CommentResponse toCommentResponse(Comment c, List<CommentResponse> replies, User currentUser) {
        boolean isAuthor = currentUser != null && c.getAuthor().getId().equals(currentUser.getId());
        return new CommentResponse(
                c.getId(),
                c.getContent(),
                c.getAuthor().getFullName(),
                c.getReplyToName(),
                c.getParentComment() != null ? c.getParentComment().getId() : null,
                isAuthor,
                replies,
                c.getCreatedAt()
        );
    }
    @DeleteMapping("/comments/{commentId}")
    @Transactional
    public ResponseEntity<?> deleteComment(@PathVariable Long commentId, Authentication auth) {
        User currentUser = getCurrentUser(auth);
        Comment comment = commentRepository.findById(commentId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Comment not found"));

        if (!comment.getAuthor().getId().equals(currentUser.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the author can delete this comment");
        }

        // Delete nested replies first if this is a top-level comment
        List<Comment> children = commentRepository.findByParentCommentId(commentId);
        commentRepository.deleteAll(children);
        commentRepository.delete(comment);

        return ResponseEntity.noContent().build();
    }

    // 6. Mark Lost & Found Post as RESOLVED (Author only)
    @PatchMapping("/{postId}/resolve")
    public PostResponse markResolved(@PathVariable Long postId, Authentication auth) {
        User currentUser = getCurrentUser(auth);
        Post post = postRepository.findById(postId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Post not found"));

        if (!post.getAuthor().getId().equals(currentUser.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the author can resolve this post");
        }
        if (post.getCategory() != PostCategory.LOST_AND_FOUND) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Only Lost & Found posts can be resolved");
        }

        post.setLostFoundStatus(LostFoundStatus.RESOLVED);
        return toPostResponse(postRepository.save(post), currentUser);
    }
    // 7. Delete a Post (Author only)
    @DeleteMapping("/{postId}")
    @Transactional
    public ResponseEntity<?> deletePost(@PathVariable Long postId, Authentication auth) {
        User currentUser = getCurrentUser(auth);
        Post post = postRepository.findById(postId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Post not found"));

        if (!post.getAuthor().getId().equals(currentUser.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the author can delete this post");
        }

        postLikeRepository.deleteByPostId(postId);
        commentRepository.deleteByPostId(postId);
        postRepository.delete(post);

        return ResponseEntity.noContent().build();
    }
    // 8. Edit Own Post (Author only)
    @PutMapping("/{postId}")
    public PostResponse updatePost(
            @PathVariable Long postId,
            @Valid @RequestBody UpdatePostRequest req,
            Authentication auth
    ) {
        User currentUser = getCurrentUser(auth);
        Post post = postRepository.findById(postId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Post not found"));

        if (!post.getAuthor().getId().equals(currentUser.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the author can edit this post");
        }

        post.setTitle(req.title().trim());
        post.setContent(req.content().trim());

        if (req.removeAttachment() && post.getImageUrl() != null) {
            // delete of local file if stored in uploads/
            String url = post.getImageUrl();
            int idx = url.indexOf("/uploads/");
            if (idx != -1) {
                String fileName = url.substring(idx + "/uploads/".length());
                try {
                    Files.deleteIfExists(Paths.get("uploads").resolve(fileName));
                } catch (IOException ignored) {}
            }
            post.setImageUrl(null);
        }

        return toPostResponse(postRepository.save(post), currentUser);
    }

    private PostResponse toPostResponse(Post post, User currentUser) {
        long likes = postLikeRepository.countByPostId(post.getId());
        long comments = commentRepository.countByPostId(post.getId());
        boolean likedByMe = postLikeRepository.existsByPostIdAndUserId(post.getId(), currentUser.getId());
        boolean isAuthor = post.getAuthor().getId().equals(currentUser.getId());

        return new PostResponse(
                post.getId(),
                post.getTitle(),
                post.getContent(),
                post.getCategory(),
                post.getVisibility(),
                post.getDepartment(),
                post.isAnonymous(),
                post.isAnonymous() ? "Anonymous Student" : post.getAuthor().getFullName(),
                post.getLostFoundStatus(),
                post.getImageUrl(),
                likes,
                comments,
                likedByMe,
                isAuthor,
                post.getCreatedAt()
        );
    }
}
