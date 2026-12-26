package com.utkalcampus.backend.controller;

import com.utkalcampus.backend.entity.Course;
import com.utkalcampus.backend.repository.CourseRepository;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/courses")
public class CourseController {

    public record CourseItem(
            Long id,
            String code,
            String name,
            String shortName,
            String programmeType,
            Long departmentId,
            String departmentName
    ) {}

    private final CourseRepository courseRepository;

    public CourseController(CourseRepository courseRepository) {
        this.courseRepository = courseRepository;
    }

    @GetMapping
    public List<CourseItem> getCourses(@RequestParam(required = false) Long departmentId) {
        List<Course> courses = (departmentId != null)
                ? courseRepository.findByDepartmentIdAndIsActiveTrueOrderByIdAsc(departmentId)
                : courseRepository.findByIsActiveTrueOrderByDepartmentIdAscIdAsc();
        return courses.stream()
                .map(c -> new CourseItem(
                        c.getId(),
                        c.getCode(),
                        c.getName(),
                        c.getShortName(),
                        c.getProgrammeType(),
                        c.getDepartment().getId(),
                        c.getDepartment().getName()
                ))
                .toList();
    }
}
