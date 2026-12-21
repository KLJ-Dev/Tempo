package com.osis.tempo_backend.member.dto.user;

import com.osis.tempo_backend.member.entity.UserStatus;

import java.time.OffsetDateTime;
import java.util.UUID;

// 회원 응답 DTO: 가입 및 현재 회원 조회의 결과다. 비밀번호와 해시는 포함하지 않는다.
public record UserResponse(
        UUID id,
        String email,
        String displayName,
        String profileImageUrl,
        UserStatus status,
        OffsetDateTime createdAt
) {
}
