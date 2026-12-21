package com.osis.tempo_backend.member.dto.user;

public record UserLoginRequest(
        String email,
        String password
) {
}
