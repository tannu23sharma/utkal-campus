package com.utkalcampus.backend.controller;

import com.utkalcampus.backend.dto.AuthResponse;
import com.utkalcampus.backend.dto.LoginRequest;
import com.utkalcampus.backend.dto.RegisterRequest;
import com.utkalcampus.backend.entity.EmailVerificationToken;
import com.utkalcampus.backend.entity.Role;
import com.utkalcampus.backend.entity.User;
import com.utkalcampus.backend.repository.EmailVerificationTokenRepository;
import com.utkalcampus.backend.repository.UserRepository;
import com.utkalcampus.backend.security.JwtService;
import com.utkalcampus.backend.service.EmailService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.Base64;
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
    private final EmailVerificationTokenRepository tokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final EmailService emailService;
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    public AuthController(
            UserRepository userRepository,
            EmailVerificationTokenRepository tokenRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            EmailService emailService
    ) {
        this.userRepository = userRepository;
        this.tokenRepository = tokenRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.emailService = emailService;
    }
    @Value("${google.client-id}")
    private String googleClientId;

    @Value("${app.frontend-url:http://localhost:6000}")
    private String frontendUrl;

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
                    new AuthResponse(user.getId(), user.getUsername(), jwt, user.getEmail(), user.getFullName(), user.getRole().name(), user.isProfileCompleted())
            );
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("error", "Google authentication failed"));
        }
    }

    @PostMapping("/register")
    @Transactional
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
                .passwordLoginEnabled(true)
                .department(null)
                .role(Role.STUDENT)
                .profileCompleted(false)
                .emailVerified(false)
                .build();

        userRepository.save(user);
        issueAndSendConfirmation(user);

        return ResponseEntity.status(HttpStatus.CREATED)
                .body(Map.of(
                        "pendingVerification", true,
                        "email", user.getEmail(),
                        "message", "Account created. Please check your email to confirm your account."
                ));
    }

    @PostMapping("/confirm-email")
    @Transactional
    public ResponseEntity<?> confirmEmailPost(@RequestBody Map<String, String> body) {
        return confirmEmailToken(body.get("token"));
    }

    @GetMapping("/confirm-email")
    @Transactional
    public ResponseEntity<?> confirmEmailGet(@RequestParam(required = false) String token) {
        return confirmEmailToken(token);
    }

    private ResponseEntity<?> confirmEmailToken(String rawToken) {
        if (rawToken == null || rawToken.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Confirmation token is required."));
        }
        EmailVerificationToken verification = tokenRepository.findByToken(rawToken.trim()).orElse(null);
        if (verification == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "Invalid confirmation link."));
        }
        if (verification.isUsed()) {
            return ResponseEntity.badRequest().body(Map.of("error", "This confirmation link has already been used."));
        }
        if (verification.getExpiresAt().isBefore(LocalDateTime.now())) {
            return ResponseEntity.badRequest().body(Map.of("error", "This confirmation link has expired. Please request a new one."));
        }

        verification.setUsed(true);
        tokenRepository.save(verification);

        User user = verification.getUser();
        user.setEmailVerified(true);
        userRepository.save(user);

        String jwt = jwtService.generateToken(user);
        return ResponseEntity.ok(
                new AuthResponse(user.getId(), user.getUsername(), jwt, user.getEmail(), user.getFullName(), user.getRole().name(), user.isProfileCompleted())
        );
    }

    @PostMapping("/resend-confirmation")
    @Transactional
    public ResponseEntity<?> resendConfirmation(@RequestBody Map<String, String> body) {
        String rawEmail = body.get("email");
        if (rawEmail == null || rawEmail.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Email is required."));
        }
        String normalizedEmail = rawEmail.trim().toLowerCase();
        userRepository.findByEmail(normalizedEmail).ifPresent(user -> {
            if (!user.isEmailVerified()) {
                tokenRepository.deleteByUserId(user.getId());
                issueAndSendConfirmation(user);
            }
        });
        return ResponseEntity.ok(Map.of(
                "message", "If an unconfirmed account exists for this email, a new confirmation link has been sent."
        ));
    }

    private void issueAndSendConfirmation(User user) {
        byte[] bytes = new byte[32];
        SECURE_RANDOM.nextBytes(bytes);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);

        EmailVerificationToken verificationToken = EmailVerificationToken.builder()
                .token(token)
                .user(user)
                .expiresAt(LocalDateTime.now().plusHours(24))
                .used(false)
                .build();
        tokenRepository.save(verificationToken);

        String base = frontendUrl.endsWith("/") ? frontendUrl.substring(0, frontendUrl.length() - 1) : frontendUrl;
        String confirmUrl = base + "/confirm-email?token=" + token;
        emailService.sendConfirmationEmail(user.getEmail(), user.getFullName(), confirmUrl);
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

        var userOpt = userRepository.findByEmail(normalizedEmail)
                .filter(user -> user.isPasswordLoginEnabled()
                        && user.getPassword() != null
                        && passwordEncoder.matches(req.password(), user.getPassword()));

        if (userOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("error", "Invalid email or password"));
        }

        User user = userOpt.get();
        if (!user.isEmailVerified()) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of(
                            "error", "Please confirm your email address before logging in.",
                            "code", "EMAIL_NOT_VERIFIED",
                            "email", user.getEmail()
                    ));
        }

        String token = jwtService.generateToken(user);
        return ResponseEntity.ok(
                new AuthResponse(user.getId(), user.getUsername(), token, user.getEmail(), user.getFullName(), user.getRole().name(), user.isProfileCompleted())
        );
    }
}

