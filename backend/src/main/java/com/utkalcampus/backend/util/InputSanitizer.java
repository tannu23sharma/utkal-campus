package com.utkalcampus.backend.util;

/**
 * Authoritative server-side input sanitization for plain text and URLs.
 */
public final class InputSanitizer {
    private InputSanitizer() {}

    public static String sanitizePlainText(String input, int maxLength) {
        if (input == null) return null;
        String cleaned = input
                .replaceAll("<[^>]*>", "")
                .replaceAll("[\\p{Cntrl}&&[^\n\t]]", "")
                .replaceAll("[\\u200B-\\u200D\\uFEFF]", "")
                .trim();
        if (cleaned.length() > maxLength) {
            cleaned = cleaned.substring(0, maxLength);
        }
        return cleaned;
    }

    public static String sanitizeUrl(String url) {
        if (url == null || url.isBlank()) return null;
        String trimmed = url.trim();
        String lower = trimmed.toLowerCase();
        if (lower.startsWith("https://") || lower.startsWith("/uploads/") || lower.startsWith("http://localhost")) {
            return trimmed;
        }
        return null;
    }
}
