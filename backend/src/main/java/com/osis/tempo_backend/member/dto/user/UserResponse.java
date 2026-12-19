package com.osis.tempo_backend.member.dto.user;

import com.osis.tempo_backend.member.entity.UserStatus;

import java.time.OffsetDateTime;
import java.util.UUID;

public record UserResponse(
        UUID id,
        String email,
        String displayName,
        String profileImageUrl,
        UserStatus status,
        OffsetDateTime createdAt
) {
}
