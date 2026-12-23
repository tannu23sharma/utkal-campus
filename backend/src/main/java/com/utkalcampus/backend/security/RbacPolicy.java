package com.utkalcampus.backend.security;

import com.utkalcampus.backend.entity.Role;
import com.utkalcampus.backend.entity.User;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

/**
 * Centralized Role-Based Access Control (RBAC) policy guards.
 */
public final class RbacPolicy {
    private RbacPolicy() {}

    public static void assertCanEditProfile(User actor, User target) {
        if (actor == null || target == null || !actor.getId().equals(target.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Not allowed to edit this profile");
        }
    }

    public static void assertCanModerateContent(User actor, User author) {
        if (actor == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authentication required");
        }
        boolean isOwner = author != null && actor.getId().equals(author.getId());
        boolean isAdmin = actor.getRole() == Role.ADMIN;
        if (!isOwner && !isAdmin) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Not allowed to modify this content");
        }
    }
}
