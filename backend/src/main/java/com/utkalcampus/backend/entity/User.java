package com.utkalcampus.backend.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "users")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "auth_uid", unique = true)
    private UUID authUid;

    @Column(nullable = false)
    private String fullName;

    @Column(unique = true)
    private String username;

    @Column(nullable = false, unique = true)
    private String email;

    @Column(nullable = true)
    private String password;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "department_id")
    private Department departmentEntity;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "course_id")
    private Course courseEntity;

    private Integer startingYear;
    private Integer passingOutYear;

    @Column(length = 160)
    private String bio;

    @Column(columnDefinition = "TEXT")
    private String profilePictureUrl;

    @Column(columnDefinition = "TEXT")
    private String bannerImageUrl;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Role role;

    @CreationTimestamp
    private LocalDateTime createdAt;

    private LocalDateTime nameChangedAt;

    @Builder.Default
    @Column(nullable = false)
    private boolean profileCompleted = true;

    @Builder.Default
    @Column(nullable = false, columnDefinition = "boolean default true")
    private boolean emailVerified = true;

    @Builder.Default
    @Column(nullable = false, columnDefinition = "boolean default true")
    private boolean passwordLoginEnabled = true;

    @Column(unique = true)
    private String campusId;

    public String getDepartment() {
        return departmentEntity != null ? departmentEntity.getName() : null;
    }

    public Long getDepartmentId() {
        return departmentEntity != null ? departmentEntity.getId() : null;
    }

    public String getCourse() {
        return courseEntity != null ? courseEntity.getName() : null;
    }

    public Long getCourseId() {
        return courseEntity != null ? courseEntity.getId() : null;
    }

    @PrePersist
    public void generateCampusId(){
        if(this.campusId == null){
            int num = 100000 + new java.security.SecureRandom().nextInt(900000);
            this.campusId = "UTK-" + num;
        }
    }
}
