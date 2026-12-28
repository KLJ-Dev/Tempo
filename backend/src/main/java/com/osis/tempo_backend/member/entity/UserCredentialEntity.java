package com.osis.tempo_backend.member.entity;

import jakarta.persistence.*;

import java.time.OffsetDateTime;
import java.util.Optional;
import java.util.UUID;

// 자체 이메일 로그인의 인증정보 전용 Entity. 사용자 프로필과 비밀번호 해시를 분리한다.
@Entity
@Table(name = "user_credentials")
public class UserCredentialEntity {
    public UUID getUserId() {
        return this.userId;
    }

    public String getLoginEmail() {
        return this.loginEmail;
    }

    public String getPasswordHash() {
        return this.passwordHash;
    }

    public boolean isEmailVerified() {
        return this.emailVerified;
    }

    public OffsetDateTime getCreatedAt() {
        return this.createdAt;
    }

    public OffsetDateTime getUpdatedAt() {
        return this.updatedAt;
    }

    @Id
    @Column(name = "user_id")
    private UUID userId;

    // users.id를 이 테이블의 PK/FK로 공유하므로 별도 로그인 ID(UUID)를 생성하지 않는다.
    @MapsId
    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id")
    private UserEntity user;

    @Column(name = "login_email", nullable = false,
            unique = true, length = 254)
    private String loginEmail;

    // 평문 비밀번호를 저장하지 않는다. PasswordEncoder.encode()의 결과만 저장한다.
    @Column(name = "password_hash", nullable = false, length = 255)
    private String passwordHash;

    @Column(name = "email_verified", nullable = false)
    private boolean emailVerified = false;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt;

    // JPA 기본 생성자
    protected UserCredentialEntity() {
    }

    // 인증정보 생성
    public UserCredentialEntity(
            UserEntity user,
            String loginEmail,
            String passwordHash
    ) {
        this.user = user;
        this.loginEmail = loginEmail;
        this.passwordHash = passwordHash;
        this.createdAt = OffsetDateTime.now();
        this.updatedAt = this.createdAt;
    }

    public void changePassword(String passwordHash) {
        this.passwordHash = passwordHash;
        this.updatedAt = OffsetDateTime.now();
    }

    public void verifyEmail() {
        this.emailVerified = true;
        this.updatedAt = OffsetDateTime.now();
    }
}
