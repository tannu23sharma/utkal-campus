package com.utkalcampus.backend.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "departments")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Department {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 64)
    private String code;

    @Column(nullable = false, unique = true, length = 255)
    private String name;

    @Column(nullable = false, length = 128)
    private String faculty;

    @Builder.Default
    @Column(name = "is_active", nullable = false)
    private boolean isActive = true;
}
