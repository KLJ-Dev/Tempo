package com.osis.tempo_backend.member.repository;

import com.osis.tempo_backend.member.entity.UserSettingEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

// 회원 환경설정(user_settings)에 접근한다. 회원가입 시 save()로 기본 설정을 저장한다.
public interface UserSettingRepository
        extends JpaRepository<UserSettingEntity, UUID> {
}