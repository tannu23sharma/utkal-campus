package com.utkalcampus.backend.service;

import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.rendering.ImageType;
import org.apache.pdfbox.rendering.PDFRenderer;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import javax.imageio.ImageIO;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;

@Service
public class PdfThumbnailService {

    public record PdfPreviewResult(String previewImageUrl, Integer pageCount) {}

    public record PdfBytesResult(byte[] pngBytes, Integer pageCount) {}

    public PdfBytesResult renderFirstPagePng(Path pdfPath) {
        try {
            if (!hasPdfMagicBytes(pdfPath)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid PDF file.");
            }
            try {
                return CompletableFuture.supplyAsync(() -> {
                    try (PDDocument document = Loader.loadPDF(pdfPath.toFile())) {
                        int pages = document.getNumberOfPages();
                        if (pages <= 0) {
                            return new PdfBytesResult(null, null);
                        }
                        byte[] pngBytes = null;
                        try {
                            PDRectangle box = document.getPage(0).getCropBox();
                            float widthPts = box != null && box.getWidth() > 0 ? box.getWidth() : 612f;
                            float dpi = Math.max(60f, Math.min(96f, (MAX_THUMBNAIL_WIDTH * 72f) / widthPts));
                            PDFRenderer renderer = new PDFRenderer(document);
                            BufferedImage rendered = renderer.renderImageWithDPI(0, dpi, ImageType.RGB);
                            BufferedImage scaled = scaleIfNeeded(rendered);
                            ByteArrayOutputStream out = new ByteArrayOutputStream();
                            if (ImageIO.write(scaled, "png", out)) {
                                pngBytes = out.toByteArray();
                            }
                        } catch (Throwable renderEx) {
                            log.warn("PDF page-1 rasterization skipped for {}: {}", pdfPath.getFileName(), renderEx.getMessage());
                        }
                        return new PdfBytesResult(pngBytes, pages);
                    } catch (Throwable parseEx) {
                        log.warn("PDF thumbnail parser skipped for {}: {}", pdfPath.getFileName(), parseEx.getMessage());
                        return new PdfBytesResult(null, null);
                    }
                }).get(5, TimeUnit.SECONDS);
            } catch (Throwable timeoutEx) {
                log.warn("PDF thumbnail generation timed out for {}", pdfPath.getFileName());
                return new PdfBytesResult(null, null);
            }
        } catch (ResponseStatusException ex) {
            throw ex;
        } catch (Exception ex) {
            log.warn("Failed to read PDF {}: {}", pdfPath.getFileName(), ex.getMessage());
            return new PdfBytesResult(null, null);
        }
    }

    private static final Logger log = LoggerFactory.getLogger(PdfThumbnailService.class);
    private static final int MAX_THUMBNAIL_WIDTH = 720;

    static {
        System.setProperty("java.awt.headless", "true");
    }

    public boolean hasPdfMagicBytes(Path filePath) throws IOException {
        byte[] header = new byte[1024];
        try (InputStream in = Files.newInputStream(filePath)) {
            int read = in.read(header);
            if (read < 5) return false;
            String prefix = new String(header, 0, read, StandardCharsets.ISO_8859_1);
            return prefix.contains("%PDF-");
        }
    }

    public PdfPreviewResult generateFirstPageThumbnail(Path pdfPath, Path uploadDir) {
        return generateFirstPageThumbnail(pdfPath, uploadDir, UUID.randomUUID() + ".png", "/uploads/");
    }

    public PdfPreviewResult generateFirstPageThumbnail(Path pdfPath, Path targetDir, String previewName, String urlPrefix) {
        try {
            if (!hasPdfMagicBytes(pdfPath)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid PDF file.");
            }
            try {
                return CompletableFuture.supplyAsync(() -> {
                    try (PDDocument document = Loader.loadPDF(pdfPath.toFile())) {
                        int pages = document.getNumberOfPages();
                        if (pages <= 0) {
                            return new PdfPreviewResult(null, null);
                        }
                        String previewUrl = null;
                        try {
                            PDRectangle box = document.getPage(0).getCropBox();
                            float widthPts = box != null && box.getWidth() > 0 ? box.getWidth() : 612f;
                            float dpi = Math.max(60f, Math.min(96f, (MAX_THUMBNAIL_WIDTH * 72f) / widthPts));
                            PDFRenderer renderer = new PDFRenderer(document);
                            BufferedImage rendered = renderer.renderImageWithDPI(0, dpi, ImageType.RGB);
                            BufferedImage scaled = scaleIfNeeded(rendered);
                            Path previewPath = targetDir.resolve(previewName);
                            if (ImageIO.write(scaled, "png", previewPath.toFile())) {
                                previewUrl = urlPrefix + previewName;
                            }
                        } catch (Throwable renderEx) {
                            log.warn("PDF page-1 rasterization skipped for {}: {}", pdfPath.getFileName(), renderEx.getMessage());
                        }
                        return new PdfPreviewResult(previewUrl, pages);
                    } catch (Throwable parseEx) {
                        log.warn("PDF thumbnail parser skipped for {}: {}", pdfPath.getFileName(), parseEx.getMessage());
                        return new PdfPreviewResult(null, null);
                    }
                }).get(5, TimeUnit.SECONDS);
            } catch (Throwable timeoutEx) {
                log.warn("PDF thumbnail generation timed out for {}", pdfPath.getFileName());
                return new PdfPreviewResult(null, null);
            }
        } catch (ResponseStatusException ex) {
            throw ex;
        } catch (Exception ex) {
            log.warn("Failed to read PDF {}: {}", pdfPath.getFileName(), ex.getMessage());
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid PDF file.");
        }
    }

    private BufferedImage scaleIfNeeded(BufferedImage source) {
        if (source.getWidth() <= MAX_THUMBNAIL_WIDTH) {
            return source;
        }
        int targetWidth = MAX_THUMBNAIL_WIDTH;
        int targetHeight = Math.max(1, (int) Math.round((double) source.getHeight() * targetWidth / source.getWidth()));
        BufferedImage resized = new BufferedImage(targetWidth, targetHeight, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = resized.createGraphics();
        g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BILINEAR);
        g.drawImage(source, 0, 0, targetWidth, targetHeight, null);
        g.dispose();
        return resized;
    }
}
