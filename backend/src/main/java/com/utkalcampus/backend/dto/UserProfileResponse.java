package com.utkalcampus.backend.dto;

import java.time.LocalDateTime;
import java.util.List;

public record UserProfileResponse(
        Long id,
        String campusId,
        String username,
        String fullName,
        String bio,
        String profilePictureUrl,
        String bannerImageUrl,
        String department,
        String course,
        Integer startingYear,
        Integer passingOutYear,
        String role,
        LocalDateTime joinedAt,
        LocalDateTime nameChangedAt,
        List<PostResponse> myPosts,
        List<ResourceResponse> myResources
){
}
