package com.utkalcampus.backend.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "courses")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Course {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 64)
    private String code;

    @Column(nullable = false, unique = true, length = 255)
    private String name;

    @Column(name = "short_name", nullable = false, length = 40)
    private String shortName;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "department_id", nullable = false)
    private Department department;

    @Column(name = "programme_type", nullable = false, length = 32)
    private String programmeType;

    @Builder.Default
    @Column(name = "is_active", nullable = false)
    private boolean isActive = true;
}
