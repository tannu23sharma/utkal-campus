package com.utkalcampus.backend.controller;

import com.utkalcampus.backend.entity.PasswordOtpToken;
import com.utkalcampus.backend.entity.User;
import com.utkalcampus.backend.entity.UserIdentity;
import com.utkalcampus.backend.repository.PasswordOtpTokenRepository;
import com.utkalcampus.backend.repository.UserIdentityRepository;
import com.utkalcampus.backend.repository.UserRepository;
import com.utkalcampus.backend.service.EmailService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.*;

@RestController
@RequestMapping("/api/auth/security")
public class SecuritySettingsController {

    public static final String LINK_USER_SESSION_KEY = "OAUTH_LINK_USER_ID";
    private static final Set<String> SUPPORTED_PROVIDERS = Set.of("google", "github", "microsoft");
    private static final int MAX_OTP_ATTEMPTS = 5;
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    private final UserRepository userRepository;
    private final UserIdentityRepository identityRepository;
    private final PasswordOtpTokenRepository otpRepository;
    private final PasswordEncoder passwordEncoder;
    private final EmailService emailService;

    public SecuritySettingsController(
            UserRepository userRepository,
            UserIdentityRepository identityRepository,
            PasswordOtpTokenRepository otpRepository,
            PasswordEncoder passwordEncoder,
            EmailService emailService
    ) {
        this.userRepository = userRepository;
        this.identityRepository = identityRepository;
        this.otpRepository = otpRepository;
        this.passwordEncoder = passwordEncoder;
        this.emailService = emailService;
    }

    private boolean isStrongPassword(String password) {
        if (password == null || password.length() < 8) return false;
        boolean hasLower = password.chars().anyMatch(Character::isLowerCase);
        boolean hasUpper = password.chars().anyMatch(Character::isUpperCase);
        boolean hasDigit = password.chars().anyMatch(Character::isDigit);
        boolean hasSpecial = password.chars().anyMatch(ch -> !Character.isLetterOrDigit(ch));
        return hasLower && hasUpper && hasDigit && hasSpecial;
    }

    private User getCurrentUser(Authentication auth) {
        return userRepository.findByEmail(auth.getName())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not found"));
    }

    @GetMapping
    @Transactional(readOnly = true)
    public Map<String, Object> getSecurityState(Authentication auth) {
        User user = getCurrentUser(auth);
        return buildSecurityPayload(user);
    }

    @PostMapping("/password-otp")
    @Transactional
    public ResponseEntity<?> sendPasswordOtp(
            @RequestBody(required = false) Map<String, String> body,
            Authentication auth
    ) {
        User user = getCurrentUser(auth);
        boolean hadPassword = hasActivePassword(user);
        if (hadPassword && body != null && body.containsKey("currentPassword")) {
            String currentPassword = body.get("currentPassword");
            if (currentPassword == null || !passwordEncoder.matches(currentPassword, user.getPassword())) {
                return ResponseEntity.badRequest().body(Map.of("error", "Current password is incorrect."));
            }
        }
        otpRepository.deleteByUserId(user.getId());

        String code = String.valueOf(100000 + SECURE_RANDOM.nextInt(900000));
        PasswordOtpToken otp = PasswordOtpToken.builder()
                .user(user)
                .codeHash(hashOtp(code))
                .attempts(0)
                .expiresAt(LocalDateTime.now().plusMinutes(10))
                .verified(false)
                .used(false)
                .build();
        otpRepository.save(otp);

        emailService.sendPasswordOtpEmail(user.getEmail(), user.getFullName(), code);
        return ResponseEntity.ok(Map.of(
                "email", user.getEmail(),
                "message", "Verification code sent to " + user.getEmail() + ". Check your spam folder too."
        ));
    }

    @PostMapping("/password-otp/verify")
    @Transactional
    public ResponseEntity<?> verifyPasswordOtp(
            @RequestBody Map<String, String> body,
            Authentication auth
    ) {
        User user = getCurrentUser(auth);
        String code = body.get("code") != null ? body.get("code").trim() : "";
        if (code.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Verification code is required."));
        }

        PasswordOtpToken otp = otpRepository
                .findTopByUserIdAndUsedFalseOrderByCreatedAtDesc(user.getId())
                .orElse(null);
        if (otp == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "No active verification code found. Please request a new one."));
        }
        if (otp.getExpiresAt().isBefore(LocalDateTime.now())) {
            otp.setUsed(true);
            otpRepository.save(otp);
            return ResponseEntity.badRequest().body(Map.of("error", "Verification code has expired. Please request a new one."));
        }
        if (!otp.getCodeHash().equals(hashOtp(code))) {
            int nextAttempts = otp.getAttempts() + 1;
            otp.setAttempts(nextAttempts);
            if (nextAttempts >= MAX_OTP_ATTEMPTS) {
                otp.setUsed(true);
                otpRepository.save(otp);
                return ResponseEntity.badRequest().body(Map.of("error", "Too many invalid attempts. Please request a new code."));
            }
            otpRepository.save(otp);
            return ResponseEntity.badRequest().body(Map.of("error", "Invalid verification code."));
        }

        byte[] bytes = new byte[32];
        SECURE_RANDOM.nextBytes(bytes);
        String verificationToken = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        otp.setVerified(true);
        otp.setVerificationToken(verificationToken);
        otpRepository.save(otp);

        return ResponseEntity.ok(Map.of("verificationToken", verificationToken));
    }

    @PostMapping("/password")
    @Transactional
    public ResponseEntity<?> updateOrSetPassword(
            @RequestBody Map<String, String> body,
            Authentication auth
    ) {
        User user = getCurrentUser(auth);
        String newPassword = body.get("newPassword");
        String verificationToken = body.get("verificationToken");

        if (verificationToken == null || verificationToken.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of(
                    "error", "OTP verification is required before updating your password."
            ));
        }

        PasswordOtpToken otp = otpRepository
                .findByVerificationTokenAndUsedFalse(verificationToken.trim())
                .orElse(null);
        if (otp == null || !otp.getUser().getId().equals(user.getId()) || !otp.isVerified()) {
            return ResponseEntity.badRequest().body(Map.of(
                    "error", "Invalid or already used verification session."
            ));
        }
        if (otp.getExpiresAt().isBefore(LocalDateTime.now())) {
            return ResponseEntity.badRequest().body(Map.of(
                    "error", "Verification session has expired. Please request a new code."
            ));
        }

        if (!isStrongPassword(newPassword)) {
            return ResponseEntity.badRequest().body(Map.of(
                    "error", "Password must be at least 8 characters and include uppercase, lowercase, a number, and a special character."
            ));
        }

        boolean hadPassword = hasActivePassword(user);
        otp.setUsed(true);
        otpRepository.save(otp);

        user.setPassword(passwordEncoder.encode(newPassword));
        user.setPasswordLoginEnabled(true);
        userRepository.save(user);

        Map<String, Object> res = new LinkedHashMap<>(buildSecurityPayload(user));
        res.put("message", hadPassword ? "Password updated successfully." : "Password set successfully.");
        return ResponseEntity.ok(res);
    }

    @PostMapping("/link-intent/{provider}")
    public ResponseEntity<?> createLinkIntent(
            @PathVariable String provider,
            HttpServletRequest request,
            Authentication auth
    ) {
        String normalized = provider.trim().toLowerCase();
        if (!SUPPORTED_PROVIDERS.contains(normalized)) {
            return ResponseEntity.badRequest().body(Map.of("error", "Unsupported OAuth provider."));
        }
        User user = getCurrentUser(auth);
        request.getSession(true).setAttribute(LINK_USER_SESSION_KEY, user.getId());
        return ResponseEntity.ok(Map.of("provider", normalized));
    }

    @DeleteMapping("/identities/{provider}")
    @Transactional
    public ResponseEntity<?> unlinkIdentity(
            @PathVariable String provider,
            Authentication auth
    ) {
        String normalized = provider.trim().toLowerCase();
        if (!SUPPORTED_PROVIDERS.contains(normalized)) {
            return ResponseEntity.badRequest().body(Map.of("error", "Unsupported OAuth provider."));
        }

        User user = getCurrentUser(auth);
        List<UserIdentity> identities = identityRepository.findByUserId(user.getId());

        boolean isConnected = identities.stream().anyMatch(i -> i.getProvider().equalsIgnoreCase(normalized));
        if (!isConnected) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("error", "Provider is not connected."));
        }

        int activeMethods = (hasActivePassword(user) ? 1 : 0) + identities.size();
        if (activeMethods <= 1) {
            return ResponseEntity.badRequest().body(Map.of(
                    "error",
                    "At least one sign-in method required"
            ));
        }

        identityRepository.findByUserIdAndProvider(user.getId(), normalized)
                .ifPresent(identityRepository::delete);

        Map<String, Object> res = new LinkedHashMap<>(buildSecurityPayload(user));
        res.put("message", "Disconnected " + normalized + ".");
        return ResponseEntity.ok(res);
    }

    @DeleteMapping("/password")
    @Transactional
    public ResponseEntity<?> unlinkPassword(Authentication auth) {
        User user = getCurrentUser(auth);
        if (!hasActivePassword(user)) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("error", "Password is not set."));
        }
        List<UserIdentity> identities = identityRepository.findByUserId(user.getId());
        if (identities.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of(
                    "error", "At least one sign-in method required"
            ));
        }
        user.setPassword(null);
        user.setPasswordLoginEnabled(false);
        userRepository.save(user);

        Map<String, Object> res = new LinkedHashMap<>(buildSecurityPayload(user));
        res.put("message", "Password sign-in disabled.");
        return ResponseEntity.ok(res);
    }

    private boolean hasActivePassword(User user) {
        return user.isPasswordLoginEnabled() && user.getPassword() != null && !user.getPassword().isBlank();
    }

    private String hashOtp(String code) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest(code.getBytes(StandardCharsets.UTF_8));
            StringBuilder hex = new StringBuilder(digest.length * 2);
            for (byte b : digest) {
                hex.append(String.format("%02x", b));
            }
            return hex.toString();
        } catch (Exception e) {
            throw new IllegalStateException("SHA-256 unavailable", e);
        }
    }

    private Map<String, Object> buildSecurityPayload(User user) {
        boolean hasPassword = hasActivePassword(user);
        List<Map<String, Object>> identityDtos = identityRepository.findByUserId(user.getId()).stream()
                .map(i -> {
                    Map<String, Object> dto = new LinkedHashMap<>();
                    dto.put("provider", i.getProvider());
                    dto.put("email", i.getEmail());
                    dto.put("connectedAt", i.getCreatedAt());
                    return dto;
                })
                .toList();

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("email", user.getEmail());
        payload.put("hasPassword", hasPassword);
        payload.put("identities", identityDtos);
        return payload;
    }
}
