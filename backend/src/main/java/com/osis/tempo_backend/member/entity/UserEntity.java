package com.osis.tempo_backend.member.entity;

import jakarta.persistence.*;

import java.time.OffsetDateTime;
import java.util.UUID;

// JPA가 users 테이블의 한 행을 이 객체에 매핑한다. 인증 비밀번호는 별도 user_credentials에 저장한다.
@Entity
@Table(name="users")
public class UserEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "email", length = 254)
    private String email;

    @Column(name = "display_name", nullable = false, length = 100)
    private String displayName;

    @Column(name = "profile_image_url", columnDefinition = "TEXT")
    private String profileImageUrl;

    @Column(name = "status", nullable = false)
    private UserStatus status;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt;


    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt;

    // 마지막으로 이메일/비밀번호 인증을 통과한 시각. 가입만 한 회원은 null이다.
    @Column(name = "last_login_at")
    private OffsetDateTime lastLoginAt;

    @Column(name = "deleted_at")
    private OffsetDateTime deletedAt;

    // JPA 기본 생성자
    protected UserEntity() {
    }

    // 회원 생성
    public UserEntity(String email, String displayName) {
        this.email = email;
        this.displayName = displayName;
        this.status = UserStatus.ACTIVE;
        this.createdAt = OffsetDateTime.now();
        this.updatedAt = this.createdAt;
    }

    public UUID getId() {
        return this.id;
    }

    public String getEmail() {
        return this.email;
    }

    public String getDisplayName() {
        return this.displayName;
    }

    public UserStatus getStatus() {
        return this.status;
    }

    public String getProfileImageUrl() {
        return this.profileImageUrl;
    }

    public OffsetDateTime getCreatedAt() {
        return this.createdAt;
    }

    // 로그인 성공 직후 호출한다. JPA 트랜잭션 안에서 변경하면 dirty checking으로 UPDATE된다.
    // 이 메서드 자체는 SQL을 실행하지 않고 객체의 lastLoginAt 필드만 변경한다.
    // 호출자가 쓰기 트랜잭션 안에서 관리 상태의 Entity를 수정할 때 JPA가 변경을 DB에 반영한다.
    public void recordSuccessfulLogin() {
        this.lastLoginAt = OffsetDateTime.now();
    }

    public void updateProfile(
            String displayName,
            String profileImageUrl
    ) {
        this.displayName = displayName;
        this.profileImageUrl = profileImageUrl;
        this.updatedAt = OffsetDateTime.now();
    }
}
