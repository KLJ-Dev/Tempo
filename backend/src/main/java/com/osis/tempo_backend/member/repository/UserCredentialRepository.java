package com.osis.tempo_backend.member.repository;

import com.osis.tempo_backend.member.entity.UserCredentialEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

// Spring Data JPA가 구현체를 만들어 주며, 인증정보(user_credentials)에 접근한다.
public interface UserCredentialRepository
        extends JpaRepository<UserCredentialEntity, UUID> {
    // 로그인 이메일로 인증정보 조회. 결과가 없을 수 있으므로 Optional로 반환한다.
    Optional<UserCredentialEntity> findByLoginEmail(String loginEmail);
    // 회원가입 전 같은 로그인 이메일이 이미 존재하는지 조회한다.
    boolean existsByLoginEmail(String loginEmail);
}
