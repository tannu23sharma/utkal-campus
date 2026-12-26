package com.utkalcampus.backend.controller;

import com.utkalcampus.backend.dto.ResourceResponse;
import com.utkalcampus.backend.entity.AcademicResource;
import com.utkalcampus.backend.entity.ResourceType;
import com.utkalcampus.backend.entity.User;
import com.utkalcampus.backend.repository.AcademicResourceRepository;
import com.utkalcampus.backend.repository.UserRepository;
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
import java.util.UUID;

@RestController
@RequestMapping("/api/resources")
public class ResourceController {
    @org.springframework.beans.factory.annotation.Autowired
    private com.utkalcampus.backend.service.B2Storage b2;
    private final AcademicResourceRepository resourceRepository;
    private final UserRepository userRepository;

    public ResourceController(
            AcademicResourceRepository resourceRepository,
            UserRepository userRepository
    ){
        this.resourceRepository = resourceRepository;
        this.userRepository = userRepository;
    }

    private User getCurrentUser(Authentication auth){
        return userRepository.findByEmail(auth.getName())
                .orElseThrow(()-> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not found"));
    }

    //upload pyq, notes, syllabus
    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ResourceResponse> uploadResource(
            @RequestParam("title") String title,
            @RequestParam("type") ResourceType type,
            @RequestParam("department") String department,
            @RequestParam("semester") Integer semester,
            @RequestParam("subjectName") String subjectName,
            @RequestParam(value = "academicYear", required = false) String academicYear,
            @RequestPart("file") MultipartFile file,
            Authentication auth
    )throws IOException{
        User currentUser = getCurrentUser(auth);

        if(file == null || file.isEmpty()){
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please attach a file");
        }
        Files.createDirectories(Paths.get("uploads"));
        String originalName = file.getOriginalFilename() != null ? file.getOriginalFilename() : "document.pdf";
        String ext = originalName.contains(".") ? originalName.substring(originalName.lastIndexOf(".")): "";
        java.util.Set<String> allowed = type == ResourceType.SLIDES
                ? java.util.Set.of(".ppt", ".pptx")
                : java.util.Set.of(".pdf");
        if (!allowed.contains(ext.toLowerCase())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    type == ResourceType.SLIDES ? "Slides must be PPT or PPTX" : "Only PDF files are allowed");
        }
        String storedFileName = UUID.randomUUID() + ext;

        //Files.copy(file.getInputStream(), Paths.get("uploads").resolve(storedFileName), StandardCopyOption.REPLACE_EXISTING);
        b2.upload(storedFileName, file);
        String fileUrl = "/uploads/" + storedFileName;

        AcademicResource resource = AcademicResource.builder()
                .title(title.trim())
                .type(type)
                .department(department.trim())
                .semester(semester)
                .subjectName(subjectName.trim())
                .academicYear(academicYear != null ? academicYear.trim() : null)
                .fileUrl(fileUrl)
                .originalFileName(originalName)
                .uploadedBy(currentUser)
                .build();

        AcademicResource saved = resourceRepository.save(resource);
        return ResponseEntity.status(HttpStatus.CREATED).body(toResponse(saved, currentUser));
    }

    //browse and filter resources
    @GetMapping
    public List<ResourceResponse> getResources(
            @RequestParam(required = false) String department,
            @RequestParam(required = false) ResourceType type,
            @RequestParam(required = false) Integer semester,
            @RequestParam(required = false) String search,
            Authentication auth
    ) {
        User currentUser = getCurrentUser(auth);
        String trimmedSearch = (search != null) ? search.trim() : null;

        return resourceRepository.findFilteredResources(department, type, semester, trimmedSearch)
                .stream()
                .map(r -> toResponse(r, currentUser))
                .toList();
    }

    //delete resource
    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteResource(@PathVariable Long id, Authentication auth) {
        User currentUser = getCurrentUser(auth);
        AcademicResource resource = resourceRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Resource not found"));

        if (!resource.getUploadedBy().getId().equals(currentUser.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the uploader can delete this file");
        }

        resourceRepository.delete(resource);
        return ResponseEntity.noContent().build();
    }

    private ResourceResponse toResponse(AcademicResource r, User currentUser) {
        return new ResourceResponse(
                r.getId(),
                r.getTitle(),
                r.getType(),
                r.getDepartment(),
                r.getSemester(),
                r.getSubjectName(),
                r.getAcademicYear(),
                r.getFileUrl(),
                r.getOriginalFileName(),
                r.getUploadedBy().getFullName(),
                r.getUploadedBy().getId().equals(currentUser.getId()),
                r.getCreatedAt()
        );
    }
}
