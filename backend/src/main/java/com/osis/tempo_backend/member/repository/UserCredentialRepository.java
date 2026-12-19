package com.osis.tempo_backend.member.repository;

import com.osis.tempo_backend.member.entity.UserCredentialEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface UserCredentialRepository
        extends JpaRepository<UserCredentialEntity, UUID> {
    Optional<UserCredentialEntity> findByLoginEmail(String loginEmail);
    boolean existsByLoginEmail(String loginEmail);
}
