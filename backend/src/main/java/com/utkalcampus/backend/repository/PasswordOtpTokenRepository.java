package com.utkalcampus.backend.repository;

import com.utkalcampus.backend.entity.PasswordOtpToken;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface PasswordOtpTokenRepository extends JpaRepository<PasswordOtpToken, Long> {
    Optional<PasswordOtpToken> findTopByUserIdAndUsedFalseOrderByCreatedAtDesc(Long userId);
    Optional<PasswordOtpToken> findByVerificationTokenAndUsedFalse(String verificationToken);
    void deleteByUserId(Long userId);
}
