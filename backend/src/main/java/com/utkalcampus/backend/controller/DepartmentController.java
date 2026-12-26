package com.utkalcampus.backend.controller;

import com.utkalcampus.backend.entity.Department;
import com.utkalcampus.backend.repository.DepartmentRepository;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/departments")
public class DepartmentController {

    public record DepartmentItem(Long id, String code, String name) {}
    public record DepartmentGroup(String faculty, List<DepartmentItem> departments) {}

    private final DepartmentRepository departmentRepository;

    public DepartmentController(DepartmentRepository departmentRepository) {
        this.departmentRepository = departmentRepository;
    }

    @GetMapping
    public List<DepartmentGroup> getDepartments() {
        List<Department> active = departmentRepository.findByIsActiveTrueOrderByIdAsc();
        Map<String, List<DepartmentItem>> grouped = new LinkedHashMap<>();
        for (Department dept : active) {
            grouped.computeIfAbsent(dept.getFaculty(), k -> new ArrayList<>())
                    .add(new DepartmentItem(dept.getId(), dept.getCode(), dept.getName()));
        }
        return grouped.entrySet().stream()
                .map(e -> new DepartmentGroup(e.getKey(), e.getValue()))
                .toList();
    }
}
