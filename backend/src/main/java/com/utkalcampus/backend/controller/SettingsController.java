package com.utkalcampus.backend.controller;

import com.utkalcampus.backend.entity.User;
import com.utkalcampus.backend.repository.UserRepository;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.Set;

@RestController
@RequestMapping("/api/settings")
public class SettingsController {
    private final UserRepository users;

    public SettingsController(UserRepository users) {
        this.users = users;
    }

    record Update(String scope, String defaultPostVisibility, Boolean showPhoto, Boolean emailNotifs) {}

    @GetMapping
    public Map<String, Object> get(Authentication auth) {
        return toMap(users.findByEmail(auth.getName()).orElseThrow());
    }

    @PatchMapping
    public Map<String, Object> update(@RequestBody Update body, Authentication auth) {
        User user = users.findByEmail(auth.getName()).orElseThrow();
        if (body.scope() != null && Set.of("ALL", "DEPARTMENT", "PRIVATE").contains(body.scope()))
            user.setProfileVisibility(body.scope());
        if (body.defaultPostVisibility() != null && Set.of("GLOBAL", "DEPARTMENT").contains(body.defaultPostVisibility()))
            user.setDefaultPostVisibility(body.defaultPostVisibility());
        if (body.showPhoto() != null) user.setShowPhoto(body.showPhoto());
        if (body.emailNotifs() != null) user.setEmailNotifs(body.emailNotifs());
        return toMap(users.save(user));
    }

    private Map<String, Object> toMap(User u) {
        return Map.of("scope", u.getProfileVisibility(), "defaultPostVisibility", u.getDefaultPostVisibility(),
                "showPhoto", u.isShowPhoto(), "emailNotifs", u.isEmailNotifs());
    }
}