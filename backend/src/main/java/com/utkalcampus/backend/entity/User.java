package com.utkalcampus.backend.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;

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

    @Column(nullable = false)
    private String fullName;

    @Column(unique = true)
    private String username;

    @Column(nullable = false, unique = true)
    private String email;

    @Column(nullable = true)
    private String password;

    private String department;
    private String course;
    private Integer startingYear;
    private Integer passingOutYear;

    @Column(length = 160)
    private String bio;

    @Builder.Default
    @org.hibernate.annotations.ColumnDefault("'ALL'")
    @Column(nullable = false, length = 20)
    private String profileVisibility = "ALL";

    @Builder.Default
    @org.hibernate.annotations.ColumnDefault("'GLOBAL'")
    @Column(nullable = false, length = 20)
    private String defaultPostVisibility = "GLOBAL";

    @Builder.Default @Column(nullable = false, columnDefinition = "boolean default true")
    private boolean showPhoto = true;

    @Builder.Default @Column(nullable = false, columnDefinition = "boolean default true")
    private boolean emailNotifs = true;

    public String publicPhoto() {
        return showPhoto ? profilePictureUrl : null;
    }

    @Builder.Default
    @Column(nullable = false, columnDefinition = "boolean default false")
    private boolean banned = false;

    @Column(length = 1000)
    private String appeal;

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

    @PrePersist
    public void generateCampusId(){
        if(this.campusId == null){
            int num = 100000 + new java.security.SecureRandom().nextInt(900000);
            this.campusId = "UTK-" + num;
        }
    }
}
