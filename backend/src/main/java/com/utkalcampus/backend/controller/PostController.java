package com.utkalcampus.backend.controller;

import org.springframework.transaction.annotation.Transactional;
import com.utkalcampus.backend.dto.*;
import com.utkalcampus.backend.entity.*;
import com.utkalcampus.backend.repository.*;
import com.utkalcampus.backend.service.PostMapperService;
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

    private final NotificationRepository notificationRepository;
    private final PostRepository postRepository;
    private final PostLikeRepository postLikeRepository;
    private final CommentRepository commentRepository;
    private final CommentLikeRepository commentLikeRepository;
    private final CommentBookmarkRepository commentBookmarkRepository;
    private final UserRepository userRepository;
    private final PostMapperService postMapperService;

    public PostController(
            PostRepository postRepository,
            PostLikeRepository postLikeRepository,
            CommentRepository commentRepository,
            CommentLikeRepository commentLikeRepository,
            CommentBookmarkRepository commentBookmarkRepository,
            UserRepository userRepository,
            NotificationRepository notificationRepository,
            PostMapperService postMapperService
    ) {
        this.postRepository = postRepository;
        this.postLikeRepository = postLikeRepository;
        this.commentRepository = commentRepository;
        this.commentLikeRepository = commentLikeRepository;
        this.commentBookmarkRepository = commentBookmarkRepository;
        this.userRepository = userRepository;
        this.notificationRepository = notificationRepository;
        this.postMapperService = postMapperService;
    }

    private static final int POST_MAX_CHARS = 600;
    private static final int EXTENDED_MAX_CHARS = 1200;
    private static final int TITLE_MAX_CHARS = 200;
    private static final int MAX_THREAD_SEGMENTS = 10;

    private User getCurrentUser(Authentication auth) {
        return userRepository.findByEmail(auth.getName())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not found"));
    }

    public record ThreadSegmentRequest(String title, String content) {}

    public record CreateThreadRequest(
            PostCategory category,
            PostVisibility visibility,
            String issuedBy,
            AnnouncementTag tag,
            List<ThreadSegmentRequest> segments
    ) {}

    private int maxCharsFor(PostCategory category) {
        if (category == PostCategory.ANNOUNCEMENT || category == PostCategory.LOST_AND_FOUND) {
            return EXTENDED_MAX_CHARS;
        }
        return POST_MAX_CHARS;
    }

    private int visibleCharCount(String content) {
        if (content == null) return 0;
        String plain = content.replace("\r\n", "\n").replace("\r", "\n").replaceAll("<[^>]+>", "");
        return plain.trim().isEmpty() ? 0 : plain.length();
    }

    private String normalizeContentForStorage(String content) {
        if (content == null) return "";
        return content.replace("\r\n", "\n")
                .replace("\r", "\n")
                .replaceAll("\n{3,}", "\n\n")
                .trim();
    }

    private void validatePostInput(String title, String content, PostCategory category) {
        String safeTitle = title != null ? title.trim() : "";
        if (safeTitle.length() > TITLE_MAX_CHARS) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Title cannot exceed " + TITLE_MAX_CHARS + " characters"
            );
        }
        int len = visibleCharCount(content);
        if (len == 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Post content cannot be empty");
        }
        int max = maxCharsFor(category);
        if (len > max) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Content cannot exceed " + max + " characters"
            );
        }
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<PostResponse> createPost(
            @RequestParam("title") String title,
            @RequestParam("content") String content,
            @RequestParam("category") PostCategory category,
            @RequestParam("visibility") PostVisibility visibility,
            @RequestParam(value = "issuedBy", required = false) String issuedBy,
            @RequestParam(value = "tag", required = false) AnnouncementTag tag,
            @RequestParam(value = "anonymous", defaultValue = "false") boolean anonymous,
            @RequestPart(value = "image", required = false) MultipartFile image,
            Authentication auth
    ) throws IOException {
        User currentUser = getCurrentUser(auth);
        if (category == PostCategory.ANNOUNCEMENT && currentUser.getRole() != Role.ADMIN) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Not allowed to post announcements");
        }
        validatePostInput(title, content, category);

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

        LostFoundStatus initialStatus = null;
        if (category == PostCategory.LOST_AND_FOUND) {
            initialStatus = (title != null && title.trim().toUpperCase().startsWith("[FOUND]"))
                    ? LostFoundStatus.FOUND
                    : LostFoundStatus.LOST;
        }

        AnnouncementTag effectiveTag = (category == PostCategory.ANNOUNCEMENT)
                ? (tag != null ? tag : AnnouncementTag.GENERAL)
                : null;

        Post post = Post.builder()
                .title(title.trim())
                .content(normalizeContentForStorage(content))
                .category(category)
                .visibility(visibility)
                .department(targetDepartment)
                .issuedBy(issuedBy != null && !issuedBy.isBlank() ? issuedBy.trim() : null)
                .announcementTag(effectiveTag)
                .anonymous(false)
                .lostFoundStatus(initialStatus)
                .imageUrl(savedImageUrl)
                .author(currentUser)
                .build();

        Post saved = postRepository.save(post);
        return ResponseEntity.status(HttpStatus.CREATED).body(postMapperService.toPostResponse(saved, currentUser));
    }

    @PostMapping("/thread")
    public ResponseEntity<List<PostResponse>> createThread(
            @RequestBody CreateThreadRequest req,
            Authentication auth
    ) {
        User currentUser = getCurrentUser(auth);
        if (req == null || req.segments() == null || req.segments().isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Thread must contain at least one post");
        }
        if (req.segments().size() > MAX_THREAD_SEGMENTS) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Thread cannot exceed " + MAX_THREAD_SEGMENTS + " posts"
            );
        }

        PostCategory category = req.category() != null ? req.category() : PostCategory.QUESTION;
        if (category == PostCategory.ANNOUNCEMENT || category == PostCategory.LOST_AND_FOUND) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Threads are only supported for posts.");
        }
        if (category == PostCategory.ANNOUNCEMENT && currentUser.getRole() != Role.ADMIN) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Not allowed to post announcements");
        }
        PostVisibility visibility = req.visibility() != null ? req.visibility() : PostVisibility.GLOBAL;

        String targetDepartment = null;
        if (visibility == PostVisibility.DEPARTMENT) {
            if (currentUser.getDepartment() == null || currentUser.getDepartment().isBlank()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Your profile has no department set");
            }
            targetDepartment = currentUser.getDepartment();
        }

        for (int i = 0; i < req.segments().size(); i++) {
            ThreadSegmentRequest seg = req.segments().get(i);
            validatePostInput(seg.title(), seg.content(), category);
        }

        String threadId = UUID.randomUUID().toString().replace("-", "").substring(0, 12);
        LostFoundStatus initialStatus = (category == PostCategory.LOST_AND_FOUND) ? LostFoundStatus.LOST : null;
        AnnouncementTag effectiveTag = (category == PostCategory.ANNOUNCEMENT)
                ? (req.tag() != null ? req.tag() : AnnouncementTag.GENERAL)
                : null;
        String safeIssuedBy = (req.issuedBy() != null && !req.issuedBy().isBlank()) ? req.issuedBy().trim() : null;

        List<Post> savedPosts = new ArrayList<>();
        Long prevId = null;
        for (int i = 0; i < req.segments().size(); i++) {
            ThreadSegmentRequest seg = req.segments().get(i);
            String segTitle = (seg.title() != null && !seg.title().isBlank()) ? seg.title().trim() : "Campus Post";
            Post post = Post.builder()
                    .title(segTitle)
                    .content(normalizeContentForStorage(seg.content()))
                    .category(category)
                    .visibility(visibility)
                    .department(targetDepartment)
                    .issuedBy(i == 0 ? safeIssuedBy : null)
                    .announcementTag(i == 0 ? effectiveTag : null)
                    .anonymous(false)
                    .lostFoundStatus(i == 0 ? initialStatus : null)
                    .threadId(threadId)
                    .parentPostId(prevId)
                    .threadPosition(i)
                    .author(currentUser)
                    .build();
            Post saved = postRepository.save(post);
            prevId = saved.getId();
            savedPosts.add(saved);
        }

        return ResponseEntity.status(HttpStatus.CREATED).body(postMapperService.toPostResponses(savedPosts, currentUser));
    }

    @GetMapping
    public List<PostResponse> getFeed(
            @RequestParam(defaultValue = "GLOBAL") PostVisibility visibility,
            @RequestParam(required = false) PostCategory category,
            @RequestParam(required = false) AnnouncementTag tag,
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
        List<Post> feedPosts = postRepository.findFeedPosts(visibility, deptFilter, category, tag, trimmedSearch, since)
                .stream()
                .limit(30)
                .toList();
        return postMapperService.toPostResponses(feedPosts, currentUser);
    }

    private Post resolvePost(String idOrPublicId) {
        if (idOrPublicId != null && idOrPublicId.chars().allMatch(Character::isDigit)) {
            return postRepository.findById(Long.parseLong(idOrPublicId))
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Post not found"));
        }
        return postRepository.findByPublicId(idOrPublicId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Post not found"));
    }

    private void assertCanViewPost(Post post, User currentUser) {
        if (post.getVisibility() == PostVisibility.DEPARTMENT
                && post.getDepartment() != null
                && !post.getDepartment().equals(currentUser.getDepartment())
                && currentUser.getRole() != Role.ADMIN) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Not allowed to view this post");
        }
    }

    @GetMapping("/{postId}")
    public PostResponse getPostById(@PathVariable String postId, Authentication auth) {
        User currentUser = getCurrentUser(auth);
        Post post = resolvePost(postId);
        assertCanViewPost(post, currentUser);
        return postMapperService.toPostResponse(post, currentUser);
    }

    @GetMapping("/{postId}/thread")
    public List<PostResponse> getPostThread(@PathVariable String postId, Authentication auth) {
        User currentUser = getCurrentUser(auth);
        Post post = resolvePost(postId);
        assertCanViewPost(post, currentUser);
        if (post.getThreadId() == null || post.getThreadId().isBlank()) {
            return List.of(postMapperService.toPostResponse(post, currentUser));
        }
        return postMapperService.toPostResponses(
                postRepository.findByThreadIdOrderByThreadPositionAscCreatedAtAsc(post.getThreadId()),
                currentUser
        );
    }

    private void notifyUser(User recipient, User actor, String actionText, Post post) {
        if (recipient == null || actor == null || recipient.getId().equals(actor.getId())) {
            return;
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
    @PostMapping("/{postId}/like")
    @Transactional
    public Map<String, Object> toggleLike(@PathVariable Long postId, Authentication auth) {
        User currentUser = getCurrentUser(auth);
        Post post = postRepository.findById(postId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Post not found"));
        assertCanViewPost(post, currentUser);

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

    @PostMapping("/{postId}/bookmark")
    @Transactional
    public Map<String, String> notifyBookmark(@PathVariable Long postId, Authentication auth) {
        User currentUser = getCurrentUser(auth);
        Post post = postRepository.findById(postId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Post not found"));
        assertCanViewPost(post, currentUser);

        notifyUser(post.getAuthor(), currentUser, " bookmarked your post ", post);
        return Map.of("status", "ok");
    }

    @GetMapping("/{postId}/comments")
    public List<CommentResponse> getComments(Authentication auth, @PathVariable String postId) {
        User currentUser = getCurrentUser(auth);
        Post post = resolvePost(postId);
        assertCanViewPost(post, currentUser);
        List<Comment> allComments = commentRepository.findByPostIdOrderByCreatedAtAsc(post.getId());
        return postMapperService.toCommentTree(allComments, currentUser);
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
        User currentUser = getCurrentUser(auth);
        Post post = postRepository.findById(postId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Post not found"));
        assertCanViewPost(post, currentUser);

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
            String fileName = UUID.randomUUID() + ext;
            Files.copy(file.getInputStream(), Paths.get("uploads").resolve(fileName), StandardCopyOption.REPLACE_EXISTING);

            uploaded.add(new MediaAttachment(
                    "/uploads/" + fileName,
                    isVideo ? "video" : "image",
                    mime,
                    file.getSize()
            ));
        }

        return ResponseEntity.ok(uploaded);
    }

    @PostMapping("/{postId}/comments")
    @Transactional
    public ResponseEntity<CommentResponse> addComment(
            @PathVariable String postId,
            @RequestBody CreateCommentRequest req,
            Authentication auth
    ) {
        User currentUser = getCurrentUser(auth);
        Post post = resolvePost(postId);
        assertCanViewPost(post, currentUser);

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
            if (!target.getPost().getId().equals(post.getId())) {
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

        return ResponseEntity.status(HttpStatus.CREATED).body(postMapperService.toCommentTree(List.of(saved), currentUser).get(0));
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

        if (!comment.getAuthor().getId().equals(currentUser.getId()) && currentUser.getRole() != Role.ADMIN) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the author can delete this comment");
        }

        List<Comment> children = commentRepository.findByParentCommentId(commentId);
        commentRepository.deleteAll(children);
        commentRepository.delete(comment);

        return ResponseEntity.noContent().build();
    }

    @PatchMapping("/{postIdOrPublicId}/resolve")
    public PostResponse markResolved(
            @PathVariable String postIdOrPublicId,
            @RequestBody(required = false) Map<String, String> body,
            Authentication auth
    ) {
        User currentUser = getCurrentUser(auth);
        Post post;
        if (postIdOrPublicId != null && postIdOrPublicId.chars().allMatch(Character::isDigit)) {
            post = postRepository.findById(Long.parseLong(postIdOrPublicId))
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Post not found"));
        } else {
            post = postRepository.findByPublicId(postIdOrPublicId)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Post not found"));
        }

        if (!post.getAuthor().getId().equals(currentUser.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the author can resolve this post");
        }
        if (post.getCategory() != PostCategory.LOST_AND_FOUND) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Only Lost & Found posts can be resolved");
        }

        LostFoundStatus nextStatus = LostFoundStatus.RESOLVED;
        if (body != null && body.get("status") != null) {
            try {
                nextStatus = LostFoundStatus.valueOf(body.get("status").trim().toUpperCase());
            } catch (IllegalArgumentException ex) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid status");
            }
        }
        post.setLostFoundStatus(nextStatus);
        return postMapperService.toPostResponse(postRepository.save(post), currentUser);
    }

    @DeleteMapping("/{postId}")
    @Transactional
    public ResponseEntity<?> deletePost(@PathVariable Long postId, Authentication auth) {
        User currentUser = getCurrentUser(auth);
        Post post = postRepository.findById(postId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Post not found"));

        if (!post.getAuthor().getId().equals(currentUser.getId()) && currentUser.getRole() != Role.ADMIN) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the author can delete this post");
        }

        postLikeRepository.deleteByPostId(postId);
        commentRepository.deleteByPostId(postId);
        postRepository.delete(post);

        return ResponseEntity.noContent().build();
    }
}
