package com.utkalcampus.backend.controller;

import com.utkalcampus.backend.entity.Report;
import com.utkalcampus.backend.repository.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;

@RestController
public class ReportController {
    private final ReportRepository reports;
    private final PostRepository posts;
    private final UserRepository users;

    public ReportController(ReportRepository reports, PostRepository posts, UserRepository users) {
        this.reports = reports;
        this.posts = posts;
        this.users = users;
    }

    @PostMapping("/api/posts/{postId}/report")
    public Map<String, String> report(@PathVariable Long postId,
                                      @RequestBody Map<String, String> body,
                                      Authentication auth) {
        var user = users.findByEmail(auth.getName())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
        if (!posts.existsById(postId)) throw new ResponseStatusException(HttpStatus.NOT_FOUND);

        String reason = body.getOrDefault("reason", "").trim();
        if (reason.isEmpty() || reason.length() > 500) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Reason must be 1-500 characters");
        }
        if (!reports.existsByPostIdAndReporterId(postId, user.getId())) {
            reports.save(Report.builder().postId(postId).reporterId(user.getId()).reason(reason).build());
        }
        return Map.of("status", "ok");
    }
}