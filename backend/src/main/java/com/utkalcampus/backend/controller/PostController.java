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
import com.utkalcampus.backend.dto.MediaAttachment;
import com.google.gson.Gson;
import com.google.gson.reflect.TypeToken;
import java.util.ArrayList;
import java.util.Set;
import java.util.UUID;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/posts")
public class PostController {
    @org.springframework.beans.factory.annotation.Autowired
    private com.utkalcampus.backend.service.B2Storage b2;
    private final NotificationRepository notificationRepository;
    private final PostRepository postRepository;
    private final PostLikeRepository postLikeRepository;
    private final CommentRepository commentRepository;
    private final CommentLikeRepository commentLikeRepository;
    private final CommentBookmarkRepository commentBookmarkRepository;
    private final UserRepository userRepository;

    public PostController(
            PostRepository postRepository,
            PostLikeRepository postLikeRepository,
            CommentRepository commentRepository,
            CommentLikeRepository commentLikeRepository,
            CommentBookmarkRepository commentBookmarkRepository,
            UserRepository userRepository,
            NotificationRepository notificationRepository
    ) {
        this.postRepository = postRepository;
        this.postLikeRepository = postLikeRepository;
        this.commentRepository = commentRepository;
        this.commentLikeRepository = commentLikeRepository;
        this.commentBookmarkRepository = commentBookmarkRepository;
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
            if (!Set.of(".pdf", ".jpg", ".jpeg", ".png", ".webp", ".gif").contains(ext.toLowerCase())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Only images or PDF files are allowed");
            }
            String fileName = UUID.randomUUID() + ext;
            //Files.copy(image.getInputStream(), Paths.get("uploads").resolve(fileName), StandardCopyOption.REPLACE_EXISTING);
            b2.upload(fileName, image);
            savedImageUrl = "/uploads/" + fileName;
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
                .anonymous(false)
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
        String deptFilter = null;
        if (visibility == PostVisibility.DEPARTMENT) {
            deptFilter = currentUser.getDepartment();
            if (deptFilter == null || deptFilter.isBlank()) return java.util.List.of();
        }
        String trimmedSearch = (search != null) ? search.trim() : null;
        java.time.LocalDateTime since = switch (timeframe.toUpperCase()) {
            case "WEEK" -> java.time.LocalDateTime.now().minusWeeks(1);
            case "MONTH" -> java.time.LocalDateTime.now().minusMonths(1);
            default -> null;
        };
        return postRepository.findFeedPosts(visibility, deptFilter, category, trimmedSearch, since)
                .stream()
                .limit(30)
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
    @GetMapping("/{postId}")
    public PostResponse getPost(@PathVariable Long postId, Authentication auth) {
        User currentUser = getCurrentUser(auth);
        Post post = postRepository.findById(postId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Post not found"));
        return toPostResponse(post, currentUser);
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
    @org.springframework.beans.factory.annotation.Autowired
    private com.utkalcampus.backend.repository.PostBookmarkRepository bookmarks;

    @PostMapping("/{postId}/bookmark")
    @Transactional
    public void addBookmark(@PathVariable Long postId, Authentication auth) {
        User user = getCurrentUser(auth);
        Post post = postRepository.findById(postId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Post not found"));
        if (bookmarks.findByUserIdAndPostId(user.getId(), postId).isEmpty()) {
            bookmarks.save(new com.utkalcampus.backend.entity.PostBookmark(null, user.getId(), postId));
            notifyUser(post.getAuthor(), user, " bookmarked your post ", post);
        }
    }

    @DeleteMapping("/{postId}/bookmark")
    @Transactional
    public void removeBookmark(@PathVariable Long postId, Authentication auth) {
        bookmarks.findByUserIdAndPostId(getCurrentUser(auth).getId(), postId).ifPresent(bookmarks::delete);
    }

    @GetMapping("/bookmarks")
    public java.util.List<PostResponse> myBookmarks(Authentication auth) {
        User user = getCurrentUser(auth);
        return bookmarks.findByUserIdOrderByIdDesc(user.getId()).stream()
                .flatMap(b -> postRepository.findById(b.getPostId()).stream())
                .filter(p -> !p.isHidden())
                .filter(p -> p.getVisibility() != com.utkalcampus.backend.entity.PostVisibility.DEPARTMENT
                        || p.getAuthor().getId().equals(user.getId())
                        || (p.getDepartment() != null && p.getDepartment().equals(user.getDepartment())))
                .map(p -> toPostResponse(p, user))
                .toList();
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

    private static final Gson MEDIA_GSON = new Gson();
    private static final Set<String> ALLOWED_COMMENT_MIME = Set.of(
            "image/jpeg", "image/png", "image/webp", "video/mp4", "video/webm"
    );

    @PostMapping("/{postId}/comments/media")
    public ResponseEntity<List<MediaAttachment>> uploadCommentMedia(
            @PathVariable Long postId,
            @RequestParam("files") MultipartFile[] files,
            Authentication auth
    ) throws IOException {
        getCurrentUser(auth);
        postRepository.findById(postId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Post not found"));

        if (files == null || files.length == 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "No files provided");
        }

        Files.createDirectories(Paths.get("uploads"));
        List<MediaAttachment> uploaded = new ArrayList<>();

        for (MultipartFile file : files) {
            if (file.isEmpty()) continue;
            String mime = file.getContentType();
            if (mime == null || !ALLOWED_COMMENT_MIME.contains(mime.toLowerCase())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unsupported file type: " + mime);
            }
            boolean isVideo = mime.toLowerCase().startsWith("video/");
            long maxBytes = isVideo ? 25L * 1024 * 1024 : 10L * 1024 * 1024;
            if (file.getSize() > maxBytes) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "File exceeds size limit");
            }

            String ext = "";
            String originalName = file.getOriginalFilename();
            if (originalName != null && originalName.contains(".")) {
                ext = originalName.substring(originalName.lastIndexOf("."));
            }
            if (!Set.of(".jpg", ".jpeg", ".png", ".webp", ".mp4", ".webm").contains(ext.toLowerCase())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unsupported file type");
            }
            String fileName = UUID.randomUUID() + ext;
            //Files.copy(file.getInputStream(), Paths.get("uploads").resolve(fileName), StandardCopyOption.REPLACE_EXISTING);
            b2.upload(fileName, file);
            uploaded.add(new MediaAttachment(
                    "/uploads/" + fileName,
                    isVideo ? "video" : "image",
                    mime,
                    file.getSize()
            ));
        }

        return ResponseEntity.ok(uploaded);
    }

    // 5. Add a Reply/Comment to a Post
    @PostMapping("/{postId}/comments")
    @Transactional
    public ResponseEntity<CommentResponse> addComment(
            @PathVariable Long postId,
            @RequestBody CreateCommentRequest req,
            Authentication auth
    ) {
        User currentUser = getCurrentUser(auth);
        Post post = postRepository.findById(postId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Post not found"));

        String trimmedContent = req.content() != null ? req.content().trim() : "";
        List<MediaAttachment> mediaList = req.media() != null ? req.media() : List.of();
        if (trimmedContent.isEmpty() && mediaList.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Comment must have text or media");
        }

        String mediaJson = null;
        if (!mediaList.isEmpty()) {
            try {
                mediaJson = MEDIA_GSON.toJson(mediaList);
            } catch (Exception e) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid media payload");
            }
        }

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
                .content(trimmedContent)
                .mediaJson(mediaJson)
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
        List<MediaAttachment> media = List.of();
        if (c.getMediaJson() != null && !c.getMediaJson().isBlank()) {
            try {
                media = MEDIA_GSON.fromJson(c.getMediaJson(), new TypeToken<List<MediaAttachment>>() {}.getType());
            } catch (Exception ignored) {
                media = List.of();
            }
        }
        long likeCount = commentLikeRepository.countByCommentId(c.getId());
        boolean likedByCurrentUser = commentLikeRepository.existsByCommentIdAndUserId(c.getId(), currentUser.getId());
        long bookmarkCount = commentBookmarkRepository.countByCommentId(c.getId());
        boolean bookmarkedByCurrentUser = commentBookmarkRepository.existsByCommentIdAndUserId(c.getId(), currentUser.getId());
        return new CommentResponse(
                c.getId(),
                c.getPublicId(),
                c.getContent(),
                c.getAuthor().getId(),
                c.getAuthor().getUsername(),
                c.getAuthor().getFullName(),
                c.getAuthor().publicPhoto(),
                c.getReplyToName(),
                c.getParentComment() != null ? c.getParentComment().getId() : null,
                isAuthor,
                likeCount,
                likedByCurrentUser,
                bookmarkCount,
                bookmarkedByCurrentUser,
                replies,
                media,
                c.getCreatedAt()
        );
    }

    @PostMapping("/comments/{commentId}/like")
    @Transactional
    public Map<String, Object> toggleCommentLike(@PathVariable Long commentId, Authentication auth) {
        User currentUser = getCurrentUser(auth);
        Comment comment = commentRepository.findById(commentId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Comment not found"));
        var existing = commentLikeRepository.findByCommentIdAndUserId(commentId, currentUser.getId());
        boolean liked;
        if (existing.isPresent()) {
            commentLikeRepository.delete(existing.get());
            liked = false;
        } else {
            commentLikeRepository.save(CommentLike.builder().comment(comment).user(currentUser).build());
            liked = true;
        }
        long count = commentLikeRepository.countByCommentId(commentId);
        return Map.of("liked", liked, "likeCount", count);
    }

    @PostMapping("/comments/{commentId}/bookmark")
    @Transactional
    public Map<String, Object> toggleCommentBookmark(@PathVariable Long commentId, Authentication auth) {
        User currentUser = getCurrentUser(auth);
        Comment comment = commentRepository.findById(commentId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Comment not found"));
        var existing = commentBookmarkRepository.findByCommentIdAndUserId(commentId, currentUser.getId());
        boolean bookmarked;
        if (existing.isPresent()) {
            commentBookmarkRepository.delete(existing.get());
            bookmarked = false;
        } else {
            commentBookmarkRepository.save(CommentBookmark.builder().comment(comment).user(currentUser).build());
            bookmarked = true;
        }
        long count = commentBookmarkRepository.countByCommentId(commentId);
        return Map.of("bookmarked", bookmarked, "bookmarkCount", count);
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
                    b2.delete(fileName);
                    //Files.deleteIfExists(Paths.get("uploads").resolve(fileName));
                } catch (RuntimeException ignored) {}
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
                post.getPublicId(),
                post.getTitle(),
                post.getContent(),
                post.getCategory(),
                post.getVisibility(),
                post.getDepartment(),
                false,
                post.getAuthor().getId(),
                post.getAuthor().getUsername(),
                post.getAuthor().getFullName(),
                post.getAuthor().publicPhoto(),
                post.getLostFoundStatus(),
                post.getImageUrl(),
                likes,
                comments,
                likedByMe,
                isAuthor,
                post.getCreatedAt(),
                post.getAnnouncementType(),
                post.isPinned()
        );
    }
}
