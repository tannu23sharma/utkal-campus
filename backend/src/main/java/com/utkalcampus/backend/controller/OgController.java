package com.utkalcampus.backend.controller;

import com.utkalcampus.backend.entity.Post;
import com.utkalcampus.backend.entity.PostCategory;
import com.utkalcampus.backend.entity.PostVisibility;
import com.utkalcampus.backend.entity.User;
import com.utkalcampus.backend.repository.PostRepository;
import com.utkalcampus.backend.repository.UserRepository;
import com.utkalcampus.backend.service.OgImageRenderer;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.util.HtmlUtils;

import java.time.format.DateTimeFormatter;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.TimeUnit;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@RestController
@RequestMapping("/api/og")
public class OgController {

    private static final String DEFAULT_TITLE = "Utkal Campus";
    private static final String DEFAULT_DESC = "Campus announcements, discussions, shared study notes, and lost & found at Utkal University.";
    private static final String DEFAULT_IMAGE_PATH = "/api/og/image/default.png";

    private static final Pattern POST_PATH_PATTERN = Pattern.compile("^/(?:posts|announcements|resources|lost-found)/([A-Za-z0-9_-]+)$");
    private static final Pattern PROFILE_PATH_PATTERN = Pattern.compile("^/@([A-Za-z0-9_.-]+)$");

    private final OgImageRenderer ogImageRenderer;
    private final PostRepository postRepository;
    private final UserRepository userRepository;

    public OgController(
            OgImageRenderer ogImageRenderer,
            PostRepository postRepository,
            UserRepository userRepository
    ) {
        this.ogImageRenderer = ogImageRenderer;
        this.postRepository = postRepository;
        this.userRepository = userRepository;
    }

    @GetMapping(value = "/image/default.png", produces = MediaType.IMAGE_PNG_VALUE)
    public ResponseEntity<byte[]> defaultImage() {
        return pngResponse(ogImageRenderer.renderDefault());
    }

    @GetMapping(value = "/image/profile/{username}.png", produces = MediaType.IMAGE_PNG_VALUE)
    public ResponseEntity<byte[]> profileImage(@PathVariable String username) {
        Optional<User> userOpt = findPublicProfile(username);
        if (userOpt.isEmpty()) {
            return pngResponse(ogImageRenderer.renderDefault());
        }
        User u = userOpt.get();
        return pngResponse(ogImageRenderer.renderProfile(u.getFullName(), "@" + u.getUsername(), u.getProfilePictureUrl()));
    }

    @GetMapping(value = "/image/post/{idOrPublicId}.png", produces = MediaType.IMAGE_PNG_VALUE)
    public ResponseEntity<byte[]> postImage(@PathVariable String idOrPublicId) {
        Optional<Post> postOpt = findPublicPost(idOrPublicId);
        if (postOpt.isEmpty()) {
            // Strict visibility guardrail: never leak restricted/private/missing post details
            return pngResponse(ogImageRenderer.renderDefault());
        }
        Post p = postOpt.get();
        String authorName = p.isAnonymous()
                ? "Utkal Student"
                : (p.getAuthor() != null ? p.getAuthor().getFullName() : "Utkal Student");
        String datePart = p.getCreatedAt() != null
                ? p.getCreatedAt().format(DateTimeFormatter.ofPattern("d MMM yyyy"))
                : "";
        String metaLine = datePart.isEmpty() ? authorName : authorName + " · " + datePart;
        return pngResponse(ogImageRenderer.renderPost(p.getTitle(), metaLine));
    }

    @GetMapping("/meta")
    public ResponseEntity<Map<String, String>> meta(
            @RequestParam(defaultValue = "/") String path,
            HttpServletRequest request
    ) {
        OgMeta meta = resolveMeta(path, baseUrl(request));
        return ResponseEntity.ok(Map.of(
                "title", meta.title(),
                "description", meta.description(),
                "image", meta.image(),
                "type", meta.type(),
                "url", meta.url()
        ));
    }

    @GetMapping(value = "/share", produces = MediaType.TEXT_HTML_VALUE)
    public ResponseEntity<String> shareHtml(
            @RequestParam(defaultValue = "/") String path,
            HttpServletRequest request
    ) {
        OgMeta m = resolveMeta(path, baseUrl(request));
        String t = HtmlUtils.htmlEscape(m.title());
        String d = HtmlUtils.htmlEscape(m.description());
        String img = HtmlUtils.htmlEscape(m.image());
        String u = HtmlUtils.htmlEscape(m.url());
        String type = HtmlUtils.htmlEscape(m.type());

        String html = """
                <!doctype html>
                <html lang="en">
                <head>
                  <meta charset="utf-8" />
                  <title>%s</title>
                  <meta name="description" content="%s" />
                  <meta property="og:site_name" content="Utkal Campus" />
                  <meta property="og:type" content="%s" />
                  <meta property="og:title" content="%s" />
                  <meta property="og:description" content="%s" />
                  <meta property="og:image" content="%s" />
                  <meta property="og:image:width" content="1200" />
                  <meta property="og:image:height" content="630" />
                  <meta property="og:url" content="%s" />
                  <meta name="twitter:card" content="summary_large_image" />
                  <meta name="twitter:title" content="%s" />
                  <meta name="twitter:description" content="%s" />
                  <meta name="twitter:image" content="%s" />
                </head>
                <body>
                  <p>%s</p>
                </body>
                </html>
                """.formatted(t, d, type, t, d, img, u, t, d, img, t);
        return ResponseEntity.ok()
                .cacheControl(CacheControl.maxAge(5, TimeUnit.MINUTES).cachePublic())
                .body(html);
    }

    private OgMeta resolveMeta(String rawPath, String origin) {
        String path = (rawPath == null || rawPath.isBlank()) ? "/" : rawPath.trim();
        int hIdx = path.indexOf('#');
        String withoutHash = hIdx >= 0 ? path.substring(0, hIdx) : path;
        int qIdx = withoutHash.indexOf('?');
        String cleanPath = qIdx >= 0 ? withoutHash.substring(0, qIdx) : withoutHash;
        String canonicalUrl = origin + path;

        Matcher postMatcher = POST_PATH_PATTERN.matcher(cleanPath);
        if (postMatcher.matches()) {
            String idOrPublicId = postMatcher.group(1);
            Optional<Post> postOpt = findPublicPost(idOrPublicId);
            if (postOpt.isEmpty()) {
                return new OgMeta(DEFAULT_TITLE, DEFAULT_DESC, origin + DEFAULT_IMAGE_PATH, "website", canonicalUrl);
            }
            Post p = postOpt.get();
            String title = (p.getTitle() != null && !p.getTitle().isBlank())
                    ? p.getTitle().trim()
                    : DEFAULT_TITLE;
            String author = p.isAnonymous()
                    ? "Utkal Student"
                    : (p.getAuthor() != null ? p.getAuthor().getFullName() : "Utkal Student");
            String desc = p.getCategory() == PostCategory.ANNOUNCEMENT
                    ? "Campus announcement on Utkal Campus."
                    : "Shared by " + author + " on Utkal Campus.";
            return new OgMeta(title, desc, origin + "/api/og/image/post/" + idOrPublicId + ".png", "article", canonicalUrl);
        }

        Matcher profileMatcher = PROFILE_PATH_PATTERN.matcher(cleanPath);
        if (profileMatcher.matches()) {
            String username = profileMatcher.group(1);
            Optional<User> userOpt = findPublicProfile(username);
            if (userOpt.isEmpty()) {
                return new OgMeta(DEFAULT_TITLE, DEFAULT_DESC, origin + DEFAULT_IMAGE_PATH, "website", canonicalUrl);
            }
            User u = userOpt.get();
            String subtitle = buildPublicProfileSubtitle(u);
            return new OgMeta(
                    u.getFullName() + " (@" + u.getUsername() + ")",
                    subtitle.isEmpty() ? "Student profile on Utkal Campus." : subtitle,
                    origin + "/api/og/image/profile/" + u.getUsername() + ".png",
                    "profile",
                    canonicalUrl
            );
        }

        return new OgMeta(DEFAULT_TITLE, DEFAULT_DESC, origin + DEFAULT_IMAGE_PATH, "website", canonicalUrl);
    }

    private Optional<Post> findPublicPost(String idOrPublicId) {
        if (idOrPublicId == null || idOrPublicId.isBlank()) return Optional.empty();
        Optional<Post> found = Optional.empty();
        if (idOrPublicId.chars().allMatch(Character::isDigit)) {
            try {
                found = postRepository.findById(Long.parseLong(idOrPublicId));
            } catch (NumberFormatException ignored) {
                found = Optional.empty();
            }
        }
        if (found.isEmpty()) {
            found = postRepository.findByPublicId(idOrPublicId);
        }
        // Only GLOBAL posts are eligible for public/unauthenticated OG previews
        return found.filter(p -> p.getVisibility() == PostVisibility.GLOBAL);
    }

    private Optional<User> findPublicProfile(String username) {
        if (username == null || username.isBlank()) return Optional.empty();
        String clean = username.trim().replaceFirst("^@", "");
        return userRepository.findByUsername(clean).filter(User::isProfileCompleted);
    }

    private static String buildPublicProfileSubtitle(User u) {
        StringBuilder sb = new StringBuilder();
        if (u.getCourse() != null && !u.getCourse().isBlank()) sb.append(u.getCourse().trim());
        if (u.getDepartment() != null && !u.getDepartment().isBlank()) {
            if (!sb.isEmpty()) sb.append(" · ");
            sb.append(u.getDepartment().trim());
        }
        if (u.getStartingYear() != null && u.getPassingOutYear() != null) {
            if (!sb.isEmpty()) sb.append(" · ");
            sb.append(u.getStartingYear()).append("–").append(u.getPassingOutYear());
        }
        return sb.toString();
    }

    private static ResponseEntity<byte[]> pngResponse(byte[] bytes) {
        return ResponseEntity.ok()
                .contentType(MediaType.IMAGE_PNG)
                .cacheControl(CacheControl.maxAge(5, TimeUnit.MINUTES).cachePublic())
                .body(bytes);
    }

    private static String baseUrl(HttpServletRequest req) {
        String proto = req.getHeader("X-Forwarded-Proto");
        String host = req.getHeader("X-Forwarded-Host");
        if (proto != null && !proto.isBlank() && host != null && !host.isBlank()) {
            return proto + "://" + host;
        }
        int port = req.getServerPort();
        boolean isDefault = ("http".equalsIgnoreCase(req.getScheme()) && port == 80)
                || ("https".equalsIgnoreCase(req.getScheme()) && port == 443);
        return req.getScheme() + "://" + req.getServerName() + (isDefault ? "" : ":" + port);
    }

    private record OgMeta(String title, String description, String image, String type, String url) {}
}
