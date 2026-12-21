package com.osis.tempo_backend.member.repository;

import com.osis.tempo_backend.member.entity.UserEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;
import java.util.Optional;

// 회원 프로필(users) DB 접근 규격이다. JpaRepository의 save/findById 등은 직접 구현하지 않는다.
public interface UserRepository
extends JpaRepository<UserEntity, UUID> {

    // 이메일에 해당하는 회원을 조회한다. 결과가 없으면 Optional.empty()가 반환된다.
    Optional<UserEntity> findByEmail(String email);

    // 해당 이메일을 가진 회원이 존재하는지 확인한다.
    boolean existsByEmail(String email);
}
