package com.osis.tempo_backend.member.dto.user;

// 가입 요청 DTO: 외부에서 받은 이메일/비밀번호/표시 이름의 통신 규격이다.
public record UserRegisterRequest(
        String email,
        String password,
        String displayName
){
}
