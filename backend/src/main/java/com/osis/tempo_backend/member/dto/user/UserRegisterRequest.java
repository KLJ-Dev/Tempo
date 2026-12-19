package com.osis.tempo_backend.member.dto.user;

public record UserRegisterRequest(
        String email,
        String password,
        String displayName
){
}
