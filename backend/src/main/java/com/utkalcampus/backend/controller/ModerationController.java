package com.utkalcampus.backend.controller;

import com.utkalcampus.backend.entity.PostCategory;
import com.utkalcampus.backend.repository.PostRepository;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;
import java.util.Set;

@RestController
@RequestMapping("/api/moderation")
public class ModerationController {
    private final PostRepository posts;
    private final com.utkalcampus.backend.repository.ReportRepository reports;
    public ModerationController(PostRepository posts,
                                com.utkalcampus.backend.repository.ReportRepository reports) {
        this.posts = posts;
        this.reports = reports;
    }
    @GetMapping("/reports")
    public java.util.List<Map<String, Object>> openReports() {
        return reports.findByResolvedFalseOrderByCreatedAtDesc().stream()
                .flatMap(r -> posts.findById(r.getPostId()).stream().map(p -> Map.<String, Object>of(
                        "id", r.getId(), "postId", p.getId(), "reason", r.getReason(),
                        "title", p.getTitle(), "content", p.getContent())))
                .toList();
    }

    @GetMapping("/hidden")
    public java.util.List<Map<String, Object>> hiddenPosts() {
        return posts.findByHiddenTrue().stream()
                .map(p -> Map.<String, Object>of("postId", p.getId(), "title", p.getTitle(), "content", p.getContent()))
                .toList();
    }
    @PostMapping("/reports/{id}/dismiss")
    public void dismiss(@PathVariable Long id) {
        var report = reports.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        report.setResolved(true);
        reports.save(report);
    }

    @PostMapping("/posts/{id}/{action:hide|restore}")
    public void setHidden(@PathVariable Long id, @PathVariable String action) {
        var post = posts.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        post.setHidden(action.equals("hide"));
        posts.save(post);
        var related = reports.findByPostId(id);
        related.forEach(r -> r.setResolved(true));
        reports.saveAll(related);
    }
    record AnnouncementUpdate(String type, boolean pinned) {}

    @PatchMapping("/announcements/{id}")
    public Map<String, String> update(@PathVariable Long id, @RequestBody AnnouncementUpdate body) {
        var post = posts.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        if (post.getCategory() != PostCategory.ANNOUNCEMENT
                || body.type() == null || !Set.of("Exam", "General", "Event", "Urgent", "Important").contains(body.type())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        post.setAnnouncementType(body.type());
        post.setPinned(body.pinned());
        posts.save(post);
        return Map.of("status", "ok");
    }
}