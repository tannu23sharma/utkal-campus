package com.utkalcampus.backend.controller;

import com.utkalcampus.backend.dto.NotificationResponse;
import com.utkalcampus.backend.entity.Notification;
import com.utkalcampus.backend.entity.User;
import com.utkalcampus.backend.repository.NotificationRepository;
import com.utkalcampus.backend.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/notifications")
public class NotificationController {

    private final NotificationRepository notificationRepository;
    private final UserRepository userRepository;

    public NotificationController(
            NotificationRepository notificationRepository,
            UserRepository userRepository
    ) {
        this.notificationRepository = notificationRepository;
        this.userRepository = userRepository;
    }

    private User getCurrentUser(Authentication auth) {
        return userRepository.findByEmail(auth.getName())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not found"));
    }

    @GetMapping
    public Map<String, Object> getNotifications(Authentication auth) {
        User user = getCurrentUser(auth);
        long unreadCount = notificationRepository.countByRecipientIdAndIsReadFalse(user.getId());
        List<NotificationResponse> items = notificationRepository
                .findTop20ByRecipientIdOrderByCreatedAtDesc(user.getId())
                .stream()
                .map(n -> new NotificationResponse(
                        n.getId(),
                        n.getMessage(),
                        n.getPostId(),
                        n.isRead(),
                        n.getCreatedAt()
                ))
                .toList();

        return Map.of("unreadCount", unreadCount, "notifications", items);
    }

    @PatchMapping("/read-all")
    public Map<String, String> markAllRead(Authentication auth) {
        User user = getCurrentUser(auth);
        List<Notification> list = notificationRepository.findTop20ByRecipientIdOrderByCreatedAtDesc(user.getId());
        list.forEach(n -> n.setRead(true));
        notificationRepository.saveAll(list);
        return Map.of("status", "ok");
    }
}
