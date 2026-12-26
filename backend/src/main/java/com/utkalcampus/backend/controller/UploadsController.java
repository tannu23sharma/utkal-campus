package com.utkalcampus.backend.controller;

import com.utkalcampus.backend.service.B2Storage;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

import java.net.URI;

@RestController
public class UploadsController {
    private final B2Storage b2;

    public UploadsController(B2Storage b2) {
        this.b2 = b2;
    }

    @GetMapping("/uploads/{name}")
    public ResponseEntity<Void> open(@PathVariable String name) {
        return ResponseEntity.status(HttpStatus.FOUND)
                .location(URI.create(b2.temporaryUrl(name)))
                .build();
    }
}