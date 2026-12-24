package com.utkalcampus.backend.controller;

import com.utkalcampus.backend.service.LinkPreviewService;
import com.utkalcampus.backend.service.LinkPreviewService.LinkPreviewResponse;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/link-preview")
public class LinkPreviewController {

    private final LinkPreviewService linkPreviewService;

    public LinkPreviewController(LinkPreviewService linkPreviewService) {
        this.linkPreviewService = linkPreviewService;
    }

    @GetMapping
    public ResponseEntity<?> getPreview(@RequestParam String url) {
        LinkPreviewResponse preview = linkPreviewService.fetchPreview(url);
        if (preview == null) {
            return ResponseEntity.ok(Map.of("unavailable", true));
        }
        return ResponseEntity.ok(preview);
    }
}
