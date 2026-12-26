package com.utkalcampus.backend.controller;

import com.utkalcampus.backend.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;

@RestController
@RequestMapping("/api/appeal")
public class AppealController {
    private final UserRepository users;

    public AppealController(UserRepository users) {
        this.users = users;
    }

    @GetMapping
    public Map<String, Boolean> status(Authentication auth) {
        var user = users.findByEmail(auth.getName()).orElseThrow();
        return Map.of("banned", user.isBanned(), "sent", user.getAppeal() != null);
    }

    @PostMapping
    public void send(@RequestBody Map<String, String> body, Authentication auth) {
        var user = users.findByEmail(auth.getName()).orElseThrow();
        String text = body.getOrDefault("text", "").trim();
        if (!user.isBanned() || user.getAppeal() != null || text.isEmpty() || text.length() > 1000) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        user.setAppeal(text);
        users.save(user);
    }
}