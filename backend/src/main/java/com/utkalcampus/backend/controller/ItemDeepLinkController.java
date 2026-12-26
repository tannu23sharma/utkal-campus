package com.utkalcampus.backend.controller;

import com.utkalcampus.backend.dto.PostResponse;
import com.utkalcampus.backend.entity.Post;
import com.utkalcampus.backend.entity.PostCategory;
import com.utkalcampus.backend.entity.PostVisibility;
import com.utkalcampus.backend.entity.Role;
import com.utkalcampus.backend.entity.User;
import com.utkalcampus.backend.repository.PostRepository;
import com.utkalcampus.backend.repository.UserRepository;
import com.utkalcampus.backend.service.PostMapperService;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
public class ItemDeepLinkController {

    private final PostRepository postRepository;
    private final UserRepository userRepository;
    private final PostMapperService postMapperService;

    public ItemDeepLinkController(
            PostRepository postRepository,
            UserRepository userRepository,
            PostMapperService postMapperService
    ) {
        this.postRepository = postRepository;
        this.userRepository = userRepository;
        this.postMapperService = postMapperService;
    }

    @GetMapping("/api/announcements/{idOrPublicId}")
    public PostResponse getAnnouncement(@PathVariable String idOrPublicId, Authentication auth) {
        return getTypedPost(idOrPublicId, PostCategory.ANNOUNCEMENT, auth);
    }

    @GetMapping("/api/lost-found/{idOrPublicId}")
    public PostResponse getLostFound(@PathVariable String idOrPublicId, Authentication auth) {
        return getTypedPost(idOrPublicId, PostCategory.LOST_AND_FOUND, auth);
    }

    private PostResponse getTypedPost(String idOrPublicId, PostCategory expectedCategory, Authentication auth) {
        User currentUser = userRepository.findByEmail(auth.getName())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not found"));
        Post post = (idOrPublicId != null && idOrPublicId.chars().allMatch(Character::isDigit))
                ? postRepository.findById(Long.parseLong(idOrPublicId))
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Item not found"))
                : postRepository.findByPublicId(idOrPublicId)
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Item not found"));

        if (post.getCategory() != expectedCategory) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Item not found");
        }
        if (post.getVisibility() == PostVisibility.DEPARTMENT
                && post.getDepartment() != null
                && !post.getDepartment().equals(currentUser.getDepartment())
                && currentUser.getRole() != Role.ADMIN) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Not allowed to view this item");
        }
        return postMapperService.toPostResponse(post, currentUser);
    }
}
