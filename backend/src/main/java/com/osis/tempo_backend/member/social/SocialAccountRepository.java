package com.osis.tempo_backend.member.social;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.UUID;

// JPA의 필수 제네릭: 저장할 Entity와 PK 자료형을 명시한다.
public interface SocialAccountRepository extends JpaRepository<SocialAccount, UUID> {
    SocialAccount findByProviderAndProviderUserId(String provider, String providerUserId);
    boolean existsByUserId(UUID userId);
}
