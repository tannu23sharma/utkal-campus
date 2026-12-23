package com.utkalcampus.backend.controller;

import com.utkalcampus.backend.dto.PostResponse;
import com.utkalcampus.backend.dto.ResourceResponse;
import com.utkalcampus.backend.dto.UpdateProfileRequest;
import com.utkalcampus.backend.dto.UserProfileResponse;
import com.utkalcampus.backend.entity.AcademicResource;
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
@RequestMapping("/api/profile")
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
    @Transactional(readOnly = true)
    public UserProfileResponse getMyProfile(Authentication auth){
        User user = getCurrentUser(auth);
        List<PostResponse> myPosts = postRepository.findByAuthorIdOrderByCreatedAtDesc(user.getId())
                .stream()
                .map(p -> toPostResponse(p, user))
                .toList();

        List<ResourceResponse> myResources = resourceRepository.findByUploadedByIdOrderByCreatedAtDesc(user.getId())
                .stream()
                .map(r -> toResourceResponse(r, user))
                .toList();
        return new UserProfileResponse(
                user.getId(),
                user.getCampusId(),
                user.getFullName(),
                user.getEmail(),
                user.getDepartment(),
                user.getStudyYear(),
                user.getSemester(),
                user.getRole().name(),
                user.getCreatedAt(),
                myPosts,
                myResources
        );
    }

    //update name, department, semester
    @PutMapping
    public UserProfileResponse updateProfile(
            @Valid @RequestBody UpdateProfileRequest req,
            Authentication auth
    ) {
        User user = getCurrentUser(auth);
        user.setFullName(req.fullName().trim());
        user.setDepartment(req.department().trim());
        user.setStudyYear(req.studyYear().trim());
        user.setSemester(req.semester());
        user.setProfileCompleted(true);
        userRepository.save(user);

        return getMyProfile(auth);
    }

    private PostResponse toPostResponse(Post post, User currentUser) {
        long likes = postLikeRepository.countByPostId(post.getId());
        long comments = commentRepository.countByPostId(post.getId());
        boolean likedByMe = postLikeRepository.existsByPostIdAndUserId(post.getId(), currentUser.getId());

        return new PostResponse(
                post.getId(),
                post.getTitle(),
                post.getContent(),
                post.getCategory(),
                post.getVisibility(),
                post.getDepartment(),
                post.isAnonymous(),
                post.isAnonymous() ? "Anonymous Student (You)" : post.getAuthor().getFullName(),
                post.getLostFoundStatus(),
                post.getImageUrl(),
                likes,
                comments,
                likedByMe,
                true,
                post.getCreatedAt()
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
                currentUser.getFullName(),
                true,
                r.getCreatedAt()
        );
    }
}
