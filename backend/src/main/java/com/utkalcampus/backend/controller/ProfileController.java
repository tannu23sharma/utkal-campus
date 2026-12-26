package com.utkalcampus.backend.controller;

import com.utkalcampus.backend.dto.PostResponse;
import com.utkalcampus.backend.dto.ResourceResponse;
import com.utkalcampus.backend.dto.UpdateProfileRequest;
import com.utkalcampus.backend.dto.UserProfileResponse;
import com.utkalcampus.backend.entity.AcademicResource;
import com.utkalcampus.backend.entity.Comment;
import com.utkalcampus.backend.entity.Post;
import com.utkalcampus.backend.entity.User;
import com.utkalcampus.backend.repository.*;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping({"/api/profile", "/api/me"})
public class ProfileController {

    private final UserRepository userRepository;
    private final PostRepository postRepository;
    private final PostLikeRepository postLikeRepository;
    private final CommentRepository commentRepository;
    private final AcademicResourceRepository resourceRepository;

    public ProfileController(
            UserRepository userRepository,
            PostRepository postRepository,
            PostLikeRepository postLikeRepository,
            CommentRepository commentRepository,
            AcademicResourceRepository resourceRepository
    ){
        this.userRepository = userRepository;
        this.postRepository = postRepository;
        this.commentRepository = commentRepository;
        this.postLikeRepository = postLikeRepository;
        this.resourceRepository = resourceRepository;
    }

    private User getCurrentUser(Authentication auth){
        return userRepository.findByEmail(auth.getName())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not found"));
    }

    //get current user's profile
    @GetMapping
    @Transactional
    public UserProfileResponse getMyProfile(Authentication auth){
        User user = getCurrentUser(auth);
        if (user.getUsername() == null || user.getUsername().isBlank()) {
            user.setUsername(generateUniqueUsername(user.getFullName()));
            userRepository.save(user);
        }
        return buildProfileResponse(user, user);
    }

    private String generateUniqueUsername(String fullName) {
        String base = (fullName == null ? "student" : fullName)
                .toLowerCase()
                .replaceAll("[^a-z0-9]", "");
        if (base.isEmpty()) base = "student";
        String candidate = base;
        int suffix = 2;
        while (userRepository.existsByUsername(candidate)) {
            candidate = base + suffix++;
        }
        return candidate;
    }

    @GetMapping("/activity")
    @Transactional(readOnly = true)
    public List<java.util.Map<String, Object>> getMyActivity(Authentication auth) {
        User user = getCurrentUser(auth);
        return commentRepository.findByAuthorIdOrderByCreatedAtDesc(user.getId())
                .stream()
                .map(c -> {
                    java.util.Map<String, Object> item = new java.util.LinkedHashMap<>();
                    item.put("id", c.getId());
                    item.put("content", c.getContent());
                    item.put("replyToName", c.getReplyToName());
                    item.put("createdAt", c.getCreatedAt());
                    item.put("authorId", c.getAuthor().getId());
                    item.put("authorName", c.getAuthor().getFullName());
                    item.put("authorUsername", c.getAuthor().getUsername());

                    Post p = c.getPost();
                    if (p != null) {
                        java.util.Map<String, Object> postMap = new java.util.LinkedHashMap<>();
                        postMap.put("id", p.getId());
                        postMap.put("title", p.getTitle());
                        postMap.put("content", p.getContent());
                        postMap.put("createdAt", p.getCreatedAt());
                        postMap.put("authorId", p.getAuthor().getId());
                        postMap.put("authorName", p.getAuthor().getFullName());
                        postMap.put("authorUsername", p.getAuthor().getUsername());
                        item.put("post", postMap);
                    }

                    Comment parent = c.getParentComment();
                    if (parent != null) {
                        java.util.Map<String, Object> parentMap = new java.util.LinkedHashMap<>();
                        parentMap.put("id", parent.getId());
                        parentMap.put("content", parent.getContent());
                        parentMap.put("createdAt", parent.getCreatedAt());
                        parentMap.put("authorId", parent.getAuthor().getId());
                        parentMap.put("authorName", parent.getAuthor().getFullName());
                        parentMap.put("authorUsername", parent.getAuthor().getUsername());
                        item.put("parentComment", parentMap);
                    }
                    return item;
                })
                .toList();
    }

    @GetMapping("/by-username/{username}")
    @Transactional(readOnly = true)
    public UserProfileResponse getUserByUsername(@PathVariable String username, Authentication auth) {
        User viewer = getCurrentUser(auth);
        String clean = username.startsWith("@") ? username.substring(1).toLowerCase() : username.toLowerCase();
        User target = userRepository.findByUsername(clean)
                .orElseThrow(() -> new org.springframework.web.server.ResponseStatusException(
                        org.springframework.http.HttpStatus.NOT_FOUND, "User not found"));
        return buildProfileResponse(target, viewer);
    }

    @GetMapping("/{userId}")
    @Transactional(readOnly = true)
    public UserProfileResponse getUserProfile(@PathVariable Long userId, Authentication auth) {
        User viewer = getCurrentUser(auth);
        User target = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
        return buildProfileResponse(target, viewer);
    }

    private UserProfileResponse buildProfileResponse(User user, User viewer) {
        boolean self = user.getId().equals(viewer.getId());
        boolean canView = self || !"STUDENT".equals(viewer.getRole().name())
                || "ALL".equals(user.getProfileVisibility())
                || ("DEPARTMENT".equals(user.getProfileVisibility())
                && user.getDepartment() != null && user.getDepartment().equals(viewer.getDepartment()));

        List<PostResponse> myPosts = postRepository.findByAuthorIdOrderByCreatedAtDesc(user.getId())
                .stream()
                .filter(p -> self || !p.isAnonymous())
                .filter(x -> canView)
                .filter(p -> !p.isHidden())
                .filter(p -> p.getVisibility() != com.utkalcampus.backend.entity.PostVisibility.DEPARTMENT
                        || p.getAuthor().getId().equals(viewer.getId())
                        || (p.getDepartment() != null && p.getDepartment().equals(viewer.getDepartment())))
                .map(p -> toPostResponse(p, viewer))
                .toList();

        List<ResourceResponse> myResources = resourceRepository.findByUploadedByIdOrderByCreatedAtDesc(user.getId())
                .stream()
                .filter(x -> canView)
                .map(r -> toResourceResponse(r, viewer))
                .toList();
        return new UserProfileResponse(
                user.getId(),
                user.getCampusId(),
                user.getUsername(),
                user.getFullName(),
                canView ? user.getBio() : null,
                self ? user.getProfilePictureUrl() : user.publicPhoto(),
                canView ? user.getBannerImageUrl() : null,
                user.getDepartment(),
                user.getCourse(),
                user.getStartingYear(),
                user.getPassingOutYear(),
                user.getRole().name(),
                user.getCreatedAt(),
                user.getNameChangedAt(),
                myPosts,
                myResources
        );
    }

    //update name, department, course, startingYear, passingOutYear
    @PutMapping
    public UserProfileResponse updateProfile(
            @Valid @RequestBody UpdateProfileRequest req,
            Authentication auth
    ) {
        User user = getCurrentUser(auth);
        String nextName = req.fullName().trim();
        if (!nextName.equals(user.getFullName())) {
            if (user.getNameChangedAt() != null
                    && user.getNameChangedAt().plusDays(14).isAfter(java.time.LocalDateTime.now())) {
                throw new IllegalArgumentException("Name can only be changed once every 14 days");
            }
            user.setNameChangedAt(java.time.LocalDateTime.now());
        }
        user.setFullName(nextName);
        String nextBio = req.bio() != null ? req.bio().trim() : "";
        user.setBio(nextBio.isEmpty() ? null : nextBio);
        user.setDepartment(req.department().trim());
        user.setCourse(req.course() != null ? req.course().trim() : null);
        user.setStartingYear(req.startingYear());
        user.setPassingOutYear(req.passingOutYear());
        user.setProfileCompleted(true);
        userRepository.save(user);

        return getMyProfile(auth);
    }

    @PutMapping("/media")
    public UserProfileResponse updateMedia(
            @RequestBody java.util.Map<String, String> body,
            Authentication auth
    ) {
        User user = getCurrentUser(auth);
        if (body.containsKey("profilePictureUrl")) {
            String val = body.get("profilePictureUrl");
            user.setProfilePictureUrl(val != null && !val.isBlank() ? val : null);
        }
        if (body.containsKey("bannerImageUrl")) {
            String val = body.get("bannerImageUrl");
            user.setBannerImageUrl(val != null && !val.isBlank() ? val : null);
        }
        userRepository.save(user);
        return getMyProfile(auth);
    }

    private PostResponse toPostResponse(Post post, User currentUser) {
        long likes = postLikeRepository.countByPostId(post.getId());
        long comments = commentRepository.countByPostId(post.getId());
        boolean likedByMe = postLikeRepository.existsByPostIdAndUserId(post.getId(), currentUser.getId());

        return new PostResponse(
                post.getId(),
                post.getPublicId(),
                post.getTitle(),
                post.getContent(),
                post.getCategory(),
                post.getVisibility(),
                post.getDepartment(),
                post.isAnonymous(),
                post.getAuthor().getId(),
                post.getAuthor().getUsername(),
                post.isAnonymous() ? "Anonymous Student (You)" : post.getAuthor().getFullName(),
                post.isAnonymous() ? null : post.getAuthor().publicPhoto(),
                post.getLostFoundStatus(),
                post.getImageUrl(),
                likes,
                comments,
                likedByMe,
                post.getAuthor().getId().equals(currentUser.getId()),
                post.getCreatedAt(),
                post.getAnnouncementType(),
                post.isPinned()
        );
    }
    private ResourceResponse toResourceResponse(AcademicResource r, User currentUser) {
        return new ResourceResponse(
                r.getId(),
                r.getTitle(),
                r.getType(),
                r.getDepartment(),
                r.getSemester(),
                r.getSubjectName(),
                r.getAcademicYear(),
                r.getFileUrl(),
                r.getOriginalFileName(),
                r.getUploadedBy().getFullName(),
                r.getUploadedBy().getId().equals(currentUser.getId()),
                r.getCreatedAt()
        );
    }
}
