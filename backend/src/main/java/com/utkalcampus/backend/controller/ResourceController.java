package com.utkalcampus.backend.controller;

import com.utkalcampus.backend.dto.ResourceResponse;
import com.utkalcampus.backend.entity.AcademicResource;
import com.utkalcampus.backend.entity.ResourceType;
import com.utkalcampus.backend.entity.Role;
import com.utkalcampus.backend.entity.User;
import com.utkalcampus.backend.repository.AcademicResourceRepository;
import com.utkalcampus.backend.repository.CourseRepository;
import com.utkalcampus.backend.repository.UserRepository;
import com.utkalcampus.backend.service.PdfThumbnailService;
import com.utkalcampus.backend.service.SupabaseStorageService;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.nio.file.*;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@RestController
@RequestMapping("/api/resources")
public class ResourceController {

    private static final Set<String> ALLOWED_EXTENSIONS = Set.of(
            ".pdf", ".doc", ".docx", ".ppt", ".pptx", ".png", ".jpg", ".jpeg", ".webp"
    );

    private final AcademicResourceRepository resourceRepository;
    private final CourseRepository courseRepository;
    private final UserRepository userRepository;
    private final PdfThumbnailService pdfThumbnailService;
    private final SupabaseStorageService supabaseStorageService;

    public ResourceController(
            AcademicResourceRepository resourceRepository,
            CourseRepository courseRepository,
            UserRepository userRepository,
            PdfThumbnailService pdfThumbnailService,
            SupabaseStorageService supabaseStorageService
    ) {
        this.resourceRepository = resourceRepository;
        this.courseRepository = courseRepository;
        this.userRepository = userRepository;
        this.pdfThumbnailService = pdfThumbnailService;
        this.supabaseStorageService = supabaseStorageService;
    }

    private User getCurrentUser(Authentication auth) {
        return userRepository.findByEmail(auth.getName())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not found"));
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ResourceResponse> uploadResource(
            @RequestParam("title") String title,
            @RequestParam("type") ResourceType type,
            @RequestParam("courseId") Long courseId,
            @RequestParam("semester") Integer semester,
            @RequestParam("subjectName") String subjectName,
            @RequestParam(value = "academicYear", required = false) String academicYear,
            @RequestPart("file") MultipartFile file,
            Authentication auth
    ) throws IOException {
        User currentUser = getCurrentUser(auth);

        if (file == null || file.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please attach a file");
        }
        var validCourse = courseRepository.findByIdAndIsActiveTrue(courseId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Please select a valid Utkal University course."
                ));

        String rawName = file.getOriginalFilename() != null ? Paths.get(file.getOriginalFilename()).getFileName().toString() : "document.pdf";
        String originalName = rawName.replaceAll("[^a-zA-Z0-9._-]", "_");
        String ext = originalName.contains(".") ? originalName.substring(originalName.lastIndexOf(".")).toLowerCase() : "";
        if (!ALLOWED_EXTENSIONS.contains(ext)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unsupported file type.");
        }

        String publicId = UUID.randomUUID().toString().replace("-", "").substring(0, 12);
        String resolvedYear = (academicYear != null && !academicYear.isBlank()) ? academicYear.trim() : "Unspecified Year";
        String courseSlug = slugify(validCourse.getShortName(), "general", 60);
        String yearSlug = slugify(resolvedYear, "unspecified-year", 40);
        String subjectSlug = slugify(subjectName, "general", 120);

        String objectKey = "resources/" + courseSlug + "/" + yearSlug + "/" + subjectSlug + "/" + publicId + ext;
        byte[] fileBytes = file.getBytes();
        String detectedMime = ".pdf".equals(ext)
                ? "application/pdf"
                : (file.getContentType() != null && !file.getContentType().isBlank() ? file.getContentType() : "application/octet-stream");

        String fileRef = supabaseStorageService.toStorageRef(SupabaseStorageService.RESOURCES_BUCKET, objectKey);
        String previewRef = null;
        Integer pageCount = null;
        Path tempPdf = null;
        try {
            boolean isPdf = ".pdf".equals(ext) || "application/pdf".equalsIgnoreCase(file.getContentType());
            if (isPdf) {
                tempPdf = Files.createTempFile("utkal-pdf-", ".pdf");
                Files.write(tempPdf, fileBytes);
                var preview = pdfThumbnailService.renderFirstPagePng(tempPdf);
                pageCount = preview.pageCount();
                if (preview.pngBytes() != null && preview.pngBytes().length > 0) {
                    String previewKey = "resources/" + courseSlug + "/" + yearSlug + "/" + subjectSlug + "/" + publicId + "-page1.png";
                    supabaseStorageService.uploadObject(
                            SupabaseStorageService.RESOURCE_PREVIEWS_BUCKET,
                            previewKey,
                            preview.pngBytes(),
                            "image/png"
                    );
                    previewRef = supabaseStorageService.toStorageRef(SupabaseStorageService.RESOURCE_PREVIEWS_BUCKET, previewKey);
                }
            }

            supabaseStorageService.uploadObject(
                    SupabaseStorageService.RESOURCES_BUCKET,
                    objectKey,
                    fileBytes,
                    detectedMime
            );

            AcademicResource resource = AcademicResource.builder()
                    .publicId(publicId)
                    .title(title.trim())
                    .type(type)
                    .course(validCourse)
                    .courseShortSlug(courseSlug)
                    .semester(semester)
                    .subjectName(subjectName.trim())
                    .subjectSlug(subjectSlug)
                    .academicYear(resolvedYear)
                    .yearSlug(yearSlug)
                    .fileUrl(fileRef)
                    .previewImageUrl(previewRef)
                    .pageCount(pageCount)
                    .originalFileName(originalName)
                    .uploadedBy(currentUser)
                    .build();

            AcademicResource saved = resourceRepository.save(resource);
            return ResponseEntity.status(HttpStatus.CREATED).body(toResponse(saved, currentUser));
        } catch (RuntimeException ex) {
            supabaseStorageService.deleteStorageRef(fileRef);
            supabaseStorageService.deleteStorageRef(previewRef);
            throw ex;
        } finally {
            if (tempPdf != null) {
                Files.deleteIfExists(tempPdf);
            }
        }
    }

    @GetMapping
    public List<ResourceResponse> getResources(
            @RequestParam(required = false) Long courseId,
            @RequestParam(required = false) String courseSlug,
            @RequestParam(required = false) String yearSlug,
            @RequestParam(required = false) String subjectSlug,
            @RequestParam(required = false) ResourceType type,
            @RequestParam(required = false) Integer semester,
            @RequestParam(required = false) String search,
            Authentication auth
    ) {
        User currentUser = getCurrentUser(auth);
        String trimmedSearch = (search != null) ? search.trim() : null;

        return resourceRepository.findFilteredResources(
                        courseId,
                        normalizeSlugParam(courseSlug),
                        normalizeSlugParam(yearSlug),
                        normalizeSlugParam(subjectSlug),
                        type,
                        semester,
                        trimmedSearch
                )
                .stream()
                .map(r -> toResponse(r, currentUser))
                .toList();
    }

    @GetMapping("/{courseSlug}/{yearSlug}/{subjectSlug}/{publicId}")
    public ResourceResponse getResourceByHierarchy(
            @PathVariable String courseSlug,
            @PathVariable String yearSlug,
            @PathVariable String subjectSlug,
            @PathVariable String publicId,
            Authentication auth
    ) {
        User currentUser = getCurrentUser(auth);
        AcademicResource resource = resourceRepository.findByHierarchyAndPublicId(
                        normalizeSlugParam(courseSlug),
                        normalizeSlugParam(yearSlug),
                        normalizeSlugParam(subjectSlug),
                        publicId
                )
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Resource not found"));
        return toResponse(resource, currentUser);
    }

    @GetMapping("/{idOrPublicId}")
    public ResourceResponse getResource(@PathVariable String idOrPublicId, Authentication auth) {
        User currentUser = getCurrentUser(auth);
        AcademicResource resource;
        if (idOrPublicId != null && idOrPublicId.chars().allMatch(Character::isDigit)) {
            resource = resourceRepository.findByIdWithDetails(Long.parseLong(idOrPublicId))
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Resource not found"));
        } else {
            resource = resourceRepository.findByPublicId(idOrPublicId)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Resource not found"));
        }
        return toResponse(resource, currentUser);
    }

    @GetMapping("/{idOrPublicId}/file")
    public ResponseEntity<Resource> viewResourceFile(@PathVariable String idOrPublicId, Authentication auth) {
        getCurrentUser(auth);
        AcademicResource resource;
        if (idOrPublicId != null && idOrPublicId.chars().allMatch(Character::isDigit)) {
            resource = resourceRepository.findByIdWithDetails(Long.parseLong(idOrPublicId))
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Resource not found"));
        } else {
            resource = resourceRepository.findByPublicId(idOrPublicId)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Resource not found"));
        }
        String fileUrl = resource.getFileUrl();
        if (fileUrl == null || fileUrl.isBlank()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Resource file not found");
        }
        String safeName = (resource.getOriginalFileName() != null ? resource.getOriginalFileName() : "resource.pdf")
                .replaceAll("[^a-zA-Z0-9._-]", "_");
        String lower = safeName.toLowerCase();
        MediaType mediaType = lower.endsWith(".pdf")
                ? MediaType.APPLICATION_PDF
                : lower.endsWith(".png")
                  ? MediaType.IMAGE_PNG
                  : lower.endsWith(".webp")
                    ? MediaType.parseMediaType("image/webp")
                    : lower.endsWith(".jpg") || lower.endsWith(".jpeg")
                      ? MediaType.IMAGE_JPEG
                      : MediaType.APPLICATION_OCTET_STREAM;

        String[] storageParts = supabaseStorageService.parseStorageRef(fileUrl);
        if (storageParts != null) {
            byte[] bytes = supabaseStorageService.downloadObject(storageParts[0], storageParts[1]);
            return ResponseEntity.ok()
                    .contentType(mediaType)
                    .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.inline().filename(safeName).build().toString())
                    .header("X-Content-Type-Options", "nosniff")
                    .body(new ByteArrayResource(bytes));
        }

        if (!fileUrl.startsWith("/uploads/")) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Resource file not found");
        }
        String relative = fileUrl.substring("/uploads/".length());
        if (relative.contains("..") || relative.contains("\\")) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Resource file not found");
        }
        try {
            Path uploadsRoot = Paths.get("uploads").toAbsolutePath().normalize();
            Path target = uploadsRoot.resolve(relative).normalize();
            if (!target.startsWith(uploadsRoot) || !Files.exists(target)) {
                throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Resource file not found");
            }
            Resource body = new UrlResource(target.toUri());
            return ResponseEntity.ok()
                    .contentType(mediaType)
                    .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.inline().filename(safeName).build().toString())
                    .header("X-Content-Type-Options", "nosniff")
                    .body(body);
        } catch (ResponseStatusException ex) {
            throw ex;
        } catch (IOException ex) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Resource file not found");
        }
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteResource(@PathVariable Long id, Authentication auth) {
        User currentUser = getCurrentUser(auth);
        AcademicResource resource = resourceRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Resource not found"));

        if (!resource.getUploadedBy().getId().equals(currentUser.getId()) && currentUser.getRole() != Role.ADMIN) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the uploader can delete this file");
        }

        deleteLocalUpload(resource.getFileUrl());
        deleteLocalUpload(resource.getPreviewImageUrl());
        resourceRepository.delete(resource);
        return ResponseEntity.noContent().build();
    }

    private void deleteLocalUpload(String urlPath) {
        if (urlPath == null) return;
        if (urlPath.startsWith(SupabaseStorageService.STORAGE_PREFIX)) {
            supabaseStorageService.deleteStorageRef(urlPath);
            return;
        }
        if (!urlPath.startsWith("/uploads/")) return;
        String relative = urlPath.substring("/uploads/".length());
        if (relative.contains("..") || relative.contains("\\")) return;
        try {
            Path uploadsRoot = Paths.get("uploads").toAbsolutePath().normalize();
            Path target = uploadsRoot.resolve(relative).normalize();
            if (target.startsWith(uploadsRoot)) {
                Files.deleteIfExists(target);
            }
        } catch (IOException ignored) {
        }
    }

    private static String normalizeSlugParam(String raw) {
        if (raw == null || raw.isBlank()) return null;
        if (raw.contains("..") || raw.contains("/") || raw.contains("\\")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid path segment.");
        }
        return raw.trim().toLowerCase();
    }

    private static String slugify(String raw, String fallback, int maxLen) {
        if (raw == null || raw.isBlank()) return fallback;
        String cleaned = raw.trim().toLowerCase()
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("^-+|-+$", "");
        if (cleaned.isEmpty()) return fallback;
        return cleaned.length() > maxLen ? cleaned.substring(0, maxLen).replaceAll("-+$", "") : cleaned;
    }

    private ResourceResponse toResponse(AcademicResource r, User currentUser) {
        return new ResourceResponse(
                r.getId(),
                r.getPublicId(),
                r.getTitle(),
                r.getType(),
                r.getCourse().getId(),
                r.getCourse().getName(),
                r.getCourse().getShortName(),
                r.getCourseShortSlug(),
                r.getSemester(),
                r.getSubjectName(),
                r.getSubjectSlug(),
                r.getAcademicYear(),
                r.getYearSlug(),
                supabaseStorageService.resolveSignedUrl(r.getFileUrl()),
                supabaseStorageService.resolveSignedUrl(r.getPreviewImageUrl()),
                r.getPageCount(),
                r.getOriginalFileName(),
                r.getUploadedBy().getFullName(),
                r.getUploadedBy().getId().equals(currentUser.getId()),
                r.getCreatedAt()
        );
    }
}
