package com.osis.tempo_backend.member.entity;

import jakarta.persistence.*;

import java.time.OffsetDateTime;
import java.util.Optional;
import java.util.UUID;

@Entity
@Table(name = "user_credentials")
public class UserCredentialEntity {
    public UUID getUserId() {
        return userId;
    }

    public String getLoginEmail() {
        return loginEmail;
    }

    public String getPasswordHash() {
        return passwordHash;
    }

    public boolean isEmailVerified() {
        return emailVerified;
    }

    public OffsetDateTime getCreatedAt() {
        return createdAt;
    }

    public OffsetDateTime getUpdatedAt() {
        return updatedAt;
    }

    @Id
    @Column(name = "user_id")
    private UUID userId;

    @MapsId
    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id")
    private UserEntity user;

    @Column(name = "login_email", nullable = false,
            unique = true, length = 254)
    private String loginEmail;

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
