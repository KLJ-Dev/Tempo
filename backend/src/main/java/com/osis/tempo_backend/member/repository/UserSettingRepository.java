package com.osis.tempo_backend.member.repository;

import com.osis.tempo_backend.member.entity.UserSettingEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface UserSettingRepository
        extends JpaRepository<UserSettingEntity, UUID> {
}