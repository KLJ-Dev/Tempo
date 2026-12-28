package com.osis.tempo_backend.member.repository;

import com.osis.tempo_backend.member.entity.UserEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

// 회원 프로필(users) DB 접근 규격이다. JpaRepository의 save/findById 등은 직접 구현하지 않는다.
public interface UserRepository
extends JpaRepository<UserEntity, UUID> {

    // 로그인 이메일 조회는 UserCredentialRepository에서 담당한다.
}
