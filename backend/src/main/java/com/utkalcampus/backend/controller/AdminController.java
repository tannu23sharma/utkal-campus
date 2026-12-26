package com.utkalcampus.backend.controller;

import com.utkalcampus.backend.entity.Role;
import com.utkalcampus.backend.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;

@RestController
@RequestMapping("/api/admin")
public class AdminController {
    private final UserRepository users;

    public AdminController(UserRepository users) {
        this.users = users;
    }

    @PostMapping("/users")
    public Map<String, String> update(@RequestBody Map<String, String> body) {
        var user = (body.containsKey("userId")
                ? users.findById(Long.valueOf(body.get("userId")))
                : users.findByEmail(body.getOrDefault("email", "").trim()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        if (user.getRole() == Role.ADMIN) throw new ResponseStatusException(HttpStatus.FORBIDDEN);

        switch (body.getOrDefault("action", "")) {
            case "ban" -> user.setBanned(true);
            case "unban" -> { user.setBanned(false); user.setAppeal(null); }
            case "makeModerator" -> user.setRole(Role.MODERATOR);
            case "removeModerator" -> user.setRole(Role.STUDENT);
            default -> throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        users.save(user);
        return Map.of("status", "ok");
    }
    @GetMapping("/users/{id}")
    public Map<String, Boolean> status(@PathVariable Long id) {
        return Map.of("banned", users.findById(id).orElseThrow().isBanned());
    }
    @GetMapping("/banned")
    public java.util.List<Map<String, String>> banned() {
        return users.findAll().stream()
                .filter(u -> u.isBanned())
                .map(u -> Map.of("name", u.getFullName(), "email", u.getEmail(),
                        "appeal", u.getAppeal() == null ? "" : u.getAppeal()))
                .toList();
    }
}