package com.osis.tempo_backend.member.social;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

// 외부 서비스의 고유 ID와 Tempo 회원 UUID를 연결한다. 토큰과 비밀번호는 저장하지 않는다.
@Entity
@Table(name = "social_accounts")
public class SocialAccount {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(nullable = false, length = 20)
    private String provider;

    @Column(name = "provider_user_id", nullable = false, length = 255)
    private String providerUserId;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt;

    protected SocialAccount() {}

    public SocialAccount(UUID userId, String provider, String providerUserId) {
        this.userId = userId;
        this.provider = provider;
        this.providerUserId = providerUserId;
        this.createdAt = OffsetDateTime.now();
    }

    public UUID getUserId() {
        return this.userId;
    }
}
