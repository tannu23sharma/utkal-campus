package com.utkalcampus.backend.dto;

import java.time.LocalDateTime;
import java.util.List;

public record UserProfileResponse(
        Long id,
        String campusId,
        String fullName,
        String email,
        String department,
        String studyYear,
        Integer semester,
        String role,
        LocalDateTime joinedAt,
        List<PostResponse> myPosts,
        List<ResourceResponse> myResources
){
}
