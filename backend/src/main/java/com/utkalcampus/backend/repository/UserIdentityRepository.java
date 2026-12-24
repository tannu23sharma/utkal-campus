package com.utkalcampus.backend.repository;

import com.utkalcampus.backend.entity.UserIdentity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface UserIdentityRepository extends JpaRepository<UserIdentity, Long> {
    List<UserIdentity> findByUserId(Long userId);
    Optional<UserIdentity> findByProviderAndProviderSubject(String provider, String providerSubject);
    Optional<UserIdentity> findByUserIdAndProvider(Long userId, String provider);
}
