package com.osis.tempo_backend.member.dto.user;

// 로그인 요청 DTO: HTTP JSON의 email/password를 Java record로 받는다. DB Entity가 아니다.
public record UserLoginRequest(
        String email,
        String password
) {
}
