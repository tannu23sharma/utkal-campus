package com.utkalcampus.backend.service;

import org.springframework.stereotype.Service;

import javax.imageio.ImageIO;
import java.awt.*;
import java.awt.geom.Ellipse2D;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URI;
import java.util.ArrayList;
import java.util.List;

@Service
public class OgImageRenderer {

    static {
        System.setProperty("java.awt.headless", "true");
    }

    private static final int WIDTH = 1200;
    private static final int HEIGHT = 630;
    private static final int MARGIN_X = 112;
    private static final int AVATAR_SIZE = 128;
    private static final int AVATAR_GAP = 40;

    private static final Color BG_CANVAS = new Color(2, 6, 23);       // #020617
    private static final Color TEXT_PRIMARY = new Color(248, 250, 252);
    private static final Color TEXT_MUTED = new Color(148, 163, 184);

    private static final Color[] AVATAR_COLORS = {
            new Color(225, 29, 72),
            new Color(219, 39, 119),
            new Color(192, 38, 211),
            new Color(147, 51, 234),
            new Color(124, 58, 237),
            new Color(79, 70, 229),
            new Color(37, 99, 235),
            new Color(2, 132, 199),
            new Color(8, 145, 178),
            new Color(13, 148, 136),
            new Color(5, 150, 105),
            new Color(217, 119, 6),
            new Color(234, 88, 12),
            new Color(220, 38, 38),
    };

    private final LinkPreviewService linkPreviewService;

    public OgImageRenderer(LinkPreviewService linkPreviewService) {
        this.linkPreviewService = linkPreviewService;
    }

    private volatile byte[] cachedDefaultPng;

    public byte[] renderDefault() {
        byte[] cached = cachedDefaultPng;
        if (cached != null) return cached;
        byte[] rendered = renderMinimal(
                "Utkal Campus",
                "Campus announcements, discussions, study resources, and lost & found.",
                null,
                null,
                58
        );
        cachedDefaultPng = rendered;
        return rendered;
    }

    public byte[] renderProfile(String displayName, String handle, String profilePictureUrl) {
        String safeName = (displayName != null && !displayName.isBlank()) ? displayName.trim() : "Utkal Student";
        String safeHandle = (handle != null && !handle.isBlank()) ? handle.trim() : null;
        return renderMinimal(safeName, safeHandle, safeName, profilePictureUrl, 54);
    }

    public byte[] renderPost(String title, String metaLine) {
        String safeTitle = (title != null && !title.isBlank()) ? title.trim() : "Campus Post";
        return renderMinimal(safeTitle, metaLine, null, null, 52);
    }

    private byte[] renderMinimal(
            String title,
            String subtitle,
            String avatarName,
            String avatarUrl,
            int titleSize
    ) {
        BufferedImage image = new BufferedImage(WIDTH, HEIGHT, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = image.createGraphics();
        try {
            g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
            g.setRenderingHint(RenderingHints.KEY_TEXT_ANTIALIASING, RenderingHints.VALUE_TEXT_ANTIALIAS_ON);
            g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BILINEAR);

            // Single flat, edge-to-edge canvas
            g.setColor(BG_CANVAS);
            g.fillRect(0, 0, WIDTH, HEIGHT);

            int contentX = MARGIN_X;
            int maxTextWidth = WIDTH - (MARGIN_X * 2);
            boolean hasAvatar = avatarName != null && !avatarName.isBlank();

            if (hasAvatar) {
                int avY = (HEIGHT - AVATAR_SIZE) / 2;
                drawAvatar(g, MARGIN_X, avY, AVATAR_SIZE, avatarName, avatarUrl);
                contentX += AVATAR_SIZE + AVATAR_GAP;
                maxTextWidth -= (AVATAR_SIZE + AVATAR_GAP);
            }

            Font titleFont = new Font(Font.SANS_SERIF, Font.BOLD, titleSize);
            g.setFont(titleFont);
            FontMetrics titleFm = g.getFontMetrics();
            int titleLineHeight = Math.round(titleSize * 1.24f);
            List<String> titleLines = wrapText(title, titleFm, maxTextWidth, hasAvatar ? 2 : 3);

            Font subFont = new Font(Font.SANS_SERIF, Font.PLAIN, 28);
            g.setFont(subFont);
            FontMetrics subFm = g.getFontMetrics();
            int subLineHeight = 38;
            List<String> subLines = (subtitle != null && !subtitle.isBlank())
                    ? wrapText(subtitle, subFm, maxTextWidth, 2)
                    : List.of();

            int subGap = subLines.isEmpty() ? 0 : 20;
            int totalTextHeight = (titleLines.size() * titleLineHeight)
                    + subGap
                    + (subLines.size() * subLineHeight);

            int blockTop = (HEIGHT - totalTextHeight) / 2;
            int y = blockTop + titleFm.getAscent();

            g.setFont(titleFont);
            g.setColor(TEXT_PRIMARY);
            for (String line : titleLines) {
                g.drawString(line, contentX, y);
                y += titleLineHeight;
            }

            if (!subLines.isEmpty()) {
                int subY = y + subGap - (titleLineHeight - titleFm.getAscent()) + subFm.getAscent() - 8;
                g.setFont(subFont);
                g.setColor(TEXT_MUTED);
                for (String line : subLines) {
                    g.drawString(line, contentX, subY);
                    subY += subLineHeight;
                }
            }

            ByteArrayOutputStream out = new ByteArrayOutputStream();
            ImageIO.write(image, "png", out);
            return out.toByteArray();
        } catch (IOException e) {
            throw new IllegalStateException("Failed to render OG image", e);
        } finally {
            g.dispose();
        }
    }

    private void drawAvatar(
            Graphics2D g,
            int x,
            int y,
            int size,
            String avatarName,
            String avatarUrl
    ) {
        BufferedImage photo = fetchAvatarImage(avatarUrl);
        if (photo != null) {
            Shape prevClip = g.getClip();
            g.setClip(new Ellipse2D.Double(x, y, size, size));
            int pw = photo.getWidth();
            int ph = photo.getHeight();
            int crop = Math.min(pw, ph);
            int sx = (pw - crop) / 2;
            int sy = (ph - crop) / 2;
            g.drawImage(photo, x, y, x + size, y + size, sx, sy, sx + crop, sy + crop, null);
            g.setClip(prevClip);
            return;
        }

        g.setColor(avatarColor(avatarName));
        g.fill(new Ellipse2D.Double(x, y, size, size));

        String initials = twoLetterInitials(avatarName);
        g.setColor(Color.WHITE);
        g.setFont(new Font(Font.SANS_SERIF, Font.BOLD, 46));
        FontMetrics ifm = g.getFontMetrics();
        int ix = x + (size - ifm.stringWidth(initials)) / 2;
        int iy = y + ((size - ifm.getHeight()) / 2) + ifm.getAscent();
        g.drawString(initials, ix, iy);
    }

    private BufferedImage fetchAvatarImage(String avatarUrl) {
        if (avatarUrl == null || avatarUrl.isBlank()) return null;
        URI safeUri = linkPreviewService.validatePublicHttpUri(avatarUrl.trim());
        if (safeUri == null) return null;
        HttpURLConnection conn = null;
        try {
            conn = (HttpURLConnection) safeUri.toURL().openConnection();
            conn.setConnectTimeout(1500);
            conn.setReadTimeout(1500);
            conn.setInstanceFollowRedirects(false);
            conn.setRequestProperty("User-Agent", "UtkalCampus-OG/1.0");
            if (conn.getResponseCode() != HttpURLConnection.HTTP_OK) return null;
            try (InputStream in = conn.getInputStream()) {
                return ImageIO.read(in);
            }
        } catch (Exception ignored) {
            return null;
        } finally {
            if (conn != null) conn.disconnect();
        }
    }

    private static List<String> wrapText(String text, FontMetrics fm, int maxWidth, int maxLines) {
        List<String> lines = new ArrayList<>();
        if (text == null || text.isBlank()) return lines;
        String[] words = text.trim().replaceAll("\\s+", " ").split(" ");
        StringBuilder current = new StringBuilder();
        for (int i = 0; i < words.length; i++) {
            String word = words[i];
            String candidate = current.isEmpty() ? word : current + " " + word;
            if (fm.stringWidth(candidate) <= maxWidth) {
                current.setLength(0);
                current.append(candidate);
            } else {
                if (!current.isEmpty()) {
                    lines.add(current.toString());
                    current.setLength(0);
                }
                if (lines.size() >= maxLines) {
                    int lastIdx = lines.size() - 1;
                    lines.set(lastIdx, truncateToWidth(lines.get(lastIdx) + "...", fm, maxWidth));
                    return lines;
                }
                current.append(truncateToWidth(word, fm, maxWidth));
            }
        }
        if (!current.isEmpty()) {
            if (lines.size() < maxLines) {
                lines.add(current.toString());
            } else {
                int lastIdx = lines.size() - 1;
                lines.set(lastIdx, truncateToWidth(lines.get(lastIdx) + "...", fm, maxWidth));
            }
        }
        return lines;
    }

    private static String truncateToWidth(String s, FontMetrics fm, int maxWidth) {
        if (fm.stringWidth(s) <= maxWidth) return s;
        StringBuilder sb = new StringBuilder(s);
        while (sb.length() > 3 && fm.stringWidth(sb + "...") > maxWidth) {
            sb.setLength(sb.length() - 1);
        }
        return sb + "...";
    }

    private static String twoLetterInitials(String name) {
        String[] words = name.trim().split("\\s+");
        if (words.length == 0 || words[0].isEmpty()) return "U";
        if (words.length == 1) return words[0].substring(0, 1).toUpperCase();
        return (words[0].substring(0, 1) + words[1].substring(0, 1)).toUpperCase();
    }

    private static Color avatarColor(String name) {
        String normalized = name.trim().toLowerCase();
        int hash = 0x811c9dc5;
        for (int i = 0; i < normalized.length(); i++) {
            hash ^= normalized.charAt(i);
            hash *= 0x01000193;
        }
        return AVATAR_COLORS[Integer.remainderUnsigned(hash, AVATAR_COLORS.length)];
    }
}
