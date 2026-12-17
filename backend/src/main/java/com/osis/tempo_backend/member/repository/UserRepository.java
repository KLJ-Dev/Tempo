package com.osis.tempo_backend.member.repository;

import com.osis.tempo_backend.member.entity.UserEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;
import java.util.Optional;

public interface UserRepository
extends JpaRepository<UserEntity, UUID> {

    //  조건부로 UserEntity 클래스 반환. 값없으면 ?
    Optional<UserEntity> findByEmail(String email);

    boolean existsByEmail(String email);
}
