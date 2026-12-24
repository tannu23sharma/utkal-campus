package com.utkalcampus.backend.service;

import org.springframework.boot.json.JsonParserFactory;
import org.springframework.stereotype.Service;

import java.io.InputStream;
import java.net.InetAddress;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class LinkPreviewService {

    public record LinkPreviewResponse(
            String url,
            String domain,
            String title,
            String description,
            String image
    ) {}

    private record CachedEntry(LinkPreviewResponse preview, long expiresAtMs) {}

    private static final int MAX_CACHE_SIZE = 500;
    private static final long CACHE_TTL_MS = 15 * 60 * 1000L;
    private static final int MAX_REDIRECTS = 3;
    private static final int MAX_HTML_BYTES = 512 * 1024;

    private static final Pattern META_TAG_PATTERN = Pattern.compile(
            "<meta\\s+([^>]*?)>",
            Pattern.CASE_INSENSITIVE | Pattern.DOTALL
    );
    private static final Pattern ATTR_PATTERN = Pattern.compile(
            "([a-zA-Z_:.-]+)\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)'|([^\\s\"'>]+))",
            Pattern.DOTALL
    );
    private static final Pattern TITLE_PATTERN = Pattern.compile(
            "<title[^>]*>(.*?)</title>",
            Pattern.CASE_INSENSITIVE | Pattern.DOTALL
    );

    private final Map<String, CachedEntry> cache = new ConcurrentHashMap<>();
    private final HttpClient httpClient = HttpClient.newBuilder()
            .followRedirects(HttpClient.Redirect.NEVER)
            .connectTimeout(Duration.ofSeconds(3))
            .build();

    public LinkPreviewResponse fetchPreview(String rawUrl) {
        if (rawUrl == null || rawUrl.isBlank()) return null;
        String trimmed = rawUrl.trim();
        if (trimmed.length() > 2048) return null;

        CachedEntry cached = cache.get(trimmed);
        long now = System.currentTimeMillis();
        if (cached != null && cached.expiresAtMs() > now) {
            return cached.preview();
        }

        LinkPreviewResponse result = fetchWithRedirects(trimmed);
        if (cache.size() >= MAX_CACHE_SIZE) {
            cache.clear();
        }
        cache.put(trimmed, new CachedEntry(result, now + CACHE_TTL_MS));
        return result;
    }

    private LinkPreviewResponse fetchWithRedirects(String startUrl) {
        URI initialUri = validatePublicHttpUri(startUrl);
        if (initialUri != null && isYouTubeHost(initialUri.getHost())) {
            LinkPreviewResponse yt = fetchYouTubeOEmbed(initialUri);
            if (yt != null) return yt;
        }

        String currentUrl = startUrl;
        for (int hop = 0; hop <= MAX_REDIRECTS; hop++) {
            URI uri = validatePublicHttpUri(currentUrl);
            if (uri == null) return null;

            try {
                HttpRequest req = HttpRequest.newBuilder(uri)
                        .timeout(Duration.ofSeconds(4))
                        .header("User-Agent", "Mozilla/5.0 (compatible; UtkalCampusBot/1.0)")
                        .header("Accept", "text/html,application/xhtml+xml")
                        .GET()
                        .build();

                HttpResponse<InputStream> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofInputStream());
                int status = resp.statusCode();

                if (status >= 300 && status < 400) {
                    try (InputStream ignored = resp.body()) {
                        Optional<String> loc = resp.headers().firstValue("Location");
                        if (loc.isEmpty()) return null;
                        currentUrl = uri.resolve(loc.get().trim()).toString();
                        continue;
                    }
                }

                if (status < 200 || status >= 300) {
                    try (InputStream ignored = resp.body()) {
                        return null;
                    }
                }

                String contentType = resp.headers().firstValue("Content-Type").orElse("").toLowerCase();
                if (!contentType.contains("text/html") && !contentType.contains("application/xhtml")) {
                    try (InputStream ignored = resp.body()) {
                        return null;
                    }
                }

                String html;
                try (InputStream in = resp.body()) {
                    byte[] bytes = in.readNBytes(MAX_HTML_BYTES);
                    html = new String(bytes, StandardCharsets.UTF_8);
                }

                return parseHtml(uri, html);
            } catch (Exception e) {
                return null;
            }
        }
        return null;
    }

    private boolean isYouTubeHost(String host) {
        if (host == null) return false;
        String h = host.toLowerCase(Locale.ROOT);
        return h.equals("youtube.com")
                || h.equals("www.youtube.com")
                || h.equals("m.youtube.com")
                || h.equals("youtu.be")
                || h.equals("music.youtube.com");
    }

    private LinkPreviewResponse fetchYouTubeOEmbed(URI targetUri) {
        try {
            String encoded = java.net.URLEncoder.encode(targetUri.toString(), StandardCharsets.UTF_8);
            URI oembedUri = validatePublicHttpUri("https://www.youtube.com/oembed?url=" + encoded + "&format=json");
            if (oembedUri == null) return null;

            HttpRequest req = HttpRequest.newBuilder(oembedUri)
                    .timeout(Duration.ofSeconds(4))
                    .header("User-Agent", "Mozilla/5.0 (compatible; UtkalCampusBot/1.0)")
                    .header("Accept", "application/json")
                    .GET()
                    .build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            if (resp.statusCode() < 200 || resp.statusCode() >= 300) return null;

            Map<String, Object> root = JsonParserFactory.getJsonParser().parseMap(resp.body());
            Object titleObj = root.get("title");
            Object authorObj = root.get("author_name");
            Object thumbObj = root.get("thumbnail_url");
            String title = titleObj != null ? titleObj.toString() : null;
            String author = authorObj != null ? authorObj.toString() : null;
            String thumb = thumbObj != null ? thumbObj.toString() : null;
            if (title == null && thumb == null) return null;

            return new LinkPreviewResponse(
                    targetUri.toString(),
                    "youtube.com",
                    truncate(title, 180),
                    author != null && !author.isBlank() ? "YouTube · " + author : "YouTube",
                    resolveSafeImageUrl(targetUri, thumb)
            );
        } catch (Exception e) {
            return null;
        }
    }

    public URI validatePublicHttpUri(String rawUrl) {
        try {
            URI uri = URI.create(rawUrl);
            String scheme = uri.getScheme();
            if (scheme == null || (!scheme.equalsIgnoreCase("http") && !scheme.equalsIgnoreCase("https"))) {
                return null;
            }
            if (uri.getRawUserInfo() != null) {
                return null;
            }
            String host = uri.getHost();
            if (host == null || host.isBlank()) {
                return null;
            }
            String lowerHost = host.toLowerCase(Locale.ROOT);
            if (lowerHost.equals("localhost")
                    || lowerHost.endsWith(".localhost")
                    || lowerHost.endsWith(".local")
                    || lowerHost.endsWith(".internal")) {
                return null;
            }

            InetAddress[] addresses = InetAddress.getAllByName(host);
            if (addresses.length == 0) return null;
            for (InetAddress addr : addresses) {
                if (isBlockedAddress(addr)) {
                    return null;
                }
            }
            return uri;
        } catch (Exception e) {
            return null;
        }
    }

    private boolean isBlockedAddress(InetAddress addr) {
        if (addr.isAnyLocalAddress()
                || addr.isLoopbackAddress()
                || addr.isLinkLocalAddress()
                || addr.isSiteLocalAddress()
                || addr.isMulticastAddress()) {
            return true;
        }
        byte[] raw = addr.getAddress();
        if (raw.length == 4) {
            int b0 = raw[0] & 0xFF;
            int b1 = raw[1] & 0xFF;
            // Carrier-grade NAT 100.64.0.0/10, 0.0.0.0/8, 192.0.0.0/24, 198.18.0.0/15
            if (b0 == 0) return true;
            if (b0 == 100 && b1 >= 64 && b1 <= 127) return true;
            if (b0 == 198 && (b1 == 18 || b1 == 19)) return true;
        } else if (raw.length == 16) {
            // IPv6 Unique Local fc00::/7
            if ((raw[0] & 0xFE) == 0xFC) return true;
        }
        return false;
    }

    private LinkPreviewResponse parseHtml(URI baseUri, String html) {
        Map<String, String> meta = new HashMap<>();
        Matcher m = META_TAG_PATTERN.matcher(html);
        while (m.find()) {
            Map<String, String> attrs = parseAttrs(m.group(1));
            String key = attrs.getOrDefault("property", attrs.get("name"));
            String content = attrs.get("content");
            if (key != null && content != null && !content.isBlank()) {
                meta.putIfAbsent(key.toLowerCase(Locale.ROOT), decodeHtmlEntities(content.trim()));
            }
        }

        String title = firstNonBlank(
                meta.get("og:title"),
                meta.get("twitter:title"),
                extractTitleTag(html)
        );
        String description = firstNonBlank(
                meta.get("og:description"),
                meta.get("twitter:description"),
                meta.get("description")
        );
        String rawImage = firstNonBlank(
                meta.get("og:image"),
                meta.get("twitter:image")
        );
        String image = resolveSafeImageUrl(baseUri, rawImage);

        if (title == null && description == null && image == null) {
            return null;
        }

        String domain = baseUri.getHost() != null
                ? baseUri.getHost().replaceFirst("^www\\.", "")
                : "";

        return new LinkPreviewResponse(
                baseUri.toString(),
                domain,
                truncate(title, 180),
                truncate(description, 280),
                image
        );
    }

    private Map<String, String> parseAttrs(String tagBody) {
        Map<String, String> attrs = new HashMap<>();
        Matcher am = ATTR_PATTERN.matcher(tagBody);
        while (am.find()) {
            String k = am.group(1).toLowerCase(Locale.ROOT);
            String v = firstNonBlank(am.group(2), am.group(3), am.group(4));
            if (v != null) attrs.put(k, v);
        }
        return attrs;
    }

    private String extractTitleTag(String html) {
        Matcher tm = TITLE_PATTERN.matcher(html);
        if (tm.find()) {
            String raw = tm.group(1).replaceAll("\\s+", " ").trim();
            return raw.isEmpty() ? null : decodeHtmlEntities(raw);
        }
        return null;
    }

    private String resolveSafeImageUrl(URI baseUri, String rawImage) {
        if (rawImage == null || rawImage.isBlank()) return null;
        try {
            URI resolved = baseUri.resolve(rawImage.trim());
            String scheme = resolved.getScheme();
            if (scheme != null && (scheme.equalsIgnoreCase("http") || scheme.equalsIgnoreCase("https"))) {
                return resolved.toString();
            }
        } catch (Exception ignored) {
            // ignore invalid image URL
        }
        return null;
    }

    private String decodeHtmlEntities(String text) {
        return text
                .replace("&amp;", "&")
                .replace("&lt;", "<")
                .replace("&gt;", ">")
                .replace("&quot;", "\"")
                .replace("&#39;", "'")
                .replace("&apos;", "'");
    }

    private String firstNonBlank(String... values) {
        for (String v : values) {
            if (v != null && !v.isBlank()) return v;
        }
        return null;
    }

    private String truncate(String val, int maxLen) {
        if (val == null || val.length() <= maxLen) return val;
        return val.substring(0, maxLen - 1) + "…";
    }
}
