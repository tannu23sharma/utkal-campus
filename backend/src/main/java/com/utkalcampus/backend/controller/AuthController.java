package com.utkalcampus.backend.controller;

import com.utkalcampus.backend.dto.AuthResponse;
import com.utkalcampus.backend.dto.LoginRequest;
import com.utkalcampus.backend.dto.RegisterRequest;
import com.utkalcampus.backend.entity.Role;
import com.utkalcampus.backend.entity.User;
import com.utkalcampus.backend.repository.UserRepository;
import com.utkalcampus.backend.security.JwtService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import com.google.api.client.googleapis.auth.oauth2.GoogleIdToken;
import com.google.api.client.googleapis.auth.oauth2.GoogleIdTokenVerifier;
import com.google.api.client.http.javanet.NetHttpTransport;
import com.google.api.client.json.gson.GsonFactory;
import org.springframework.beans.factory.annotation.Value;
import java.util.Collections;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public AuthController(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService
    ) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }
    @Value("${google.client-id}")
    private String googleClientId;

    @PostMapping("/google")
    public ResponseEntity<?> googleLogin(@RequestBody Map<String, String> body) {
        String idTokenString = body.get("credential");
        if (idTokenString == null || idTokenString.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Missing Google credential"));
        }

        try {
            GoogleIdTokenVerifier verifier = new GoogleIdTokenVerifier.Builder(
                    new NetHttpTransport(), GsonFactory.getDefaultInstance())
                    .setAudience(Collections.singletonList(googleClientId))
                    .build();

            GoogleIdToken idToken = verifier.verify(idTokenString);
            if (idToken == null) {
                return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                        .body(Map.of("error", "Invalid Google token"));
            }

            GoogleIdToken.Payload payload = idToken.getPayload();
            String email = payload.getEmail().trim().toLowerCase();
            String name = (String) payload.get("name");
            String mode = body.getOrDefault("mode", "LOGIN");
            var existingUser = userRepository.findByEmail(email);

            // Find existing student OR auto-register on first Google Sign-In
            if (existingUser.isEmpty() && "LOGIN".equalsIgnoreCase(mode)) {
                return ResponseEntity.status(HttpStatus.NOT_FOUND)
                        .body(Map.of("error", "No account found with this Google email. Please register first."));
            }

            User user = userRepository.findByEmail(email).orElseGet(() -> {
                String baseName = name != null ? name : email.split("@")[0];
                User newUser = User.builder()
                        .fullName(baseName)
                        .username(generateUniqueUsername(baseName))
                        .email(email)
                        .department("Computer Science & Applications")
                        .role(Role.STUDENT)
                        .profileCompleted(false)
                        .build();
                return userRepository.save(newUser);
            });

            String jwt = jwtService.generateToken(user);
            return ResponseEntity.ok(
                    new AuthResponse(jwt, user.getEmail(), user.getFullName(), user.getRole().name(), user.isProfileCompleted())
            );
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("error", "Google authentication failed"));
        }
    }

    @PostMapping("/register")
    public ResponseEntity<?> register(@Valid @RequestBody RegisterRequest req) {
        String normalizedEmail = req.email().trim().toLowerCase();

        if (userRepository.existsByEmail(normalizedEmail)) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(Map.of("error", "Email is already registered"));
        }

        User user = User.builder()
                .fullName(req.fullName().trim())
                .username(generateUniqueUsername(req.fullName()))
                .email(normalizedEmail)
                .password(passwordEncoder.encode(req.password()))
                .department(req.department())
                .course(req.course())
                .startingYear(req.startingYear())
                .passingOutYear(req.passingOutYear())
                .role(Role.STUDENT)
                .build();

        userRepository.save(user);
        String token = jwtService.generateToken(user);

        return ResponseEntity.status(HttpStatus.CREATED)
                .body(new AuthResponse(token, user.getEmail(), user.getFullName(), user.getRole().name(), user.isProfileCompleted()));
    }

    private String generateUniqueUsername(String fullName) {
        String base = (fullName == null ? "student" : fullName)
                .toLowerCase()
                .replaceAll("[^a-z0-9]", "");
        if (base.isEmpty()) base = "student";
        String candidate = base;
        int suffix = 2;
        while (userRepository.existsByUsername(candidate)) {
            candidate = base + suffix++;
        }
        return candidate;
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@Valid @RequestBody LoginRequest req) {
        String normalizedEmail = req.email().trim().toLowerCase();

        return userRepository.findByEmail(normalizedEmail)
                .filter(user ->user.getPassword() != null && passwordEncoder.matches(req.password(), user.getPassword()))
                .<ResponseEntity<?>>map(user -> {
                    String token = jwtService.generateToken(user);
                    return ResponseEntity.ok(
                            new AuthResponse(token, user.getEmail(), user.getFullName(), user.getRole().name(), user.isProfileCompleted())
                    );
                })
                .orElseGet(() -> ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                        .body(Map.of("error", "Invalid email or password")));
    }
}

