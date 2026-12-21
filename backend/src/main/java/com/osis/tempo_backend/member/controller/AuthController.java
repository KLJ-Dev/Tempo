package com.osis.tempo_backend.member.controller;

import com.osis.tempo_backend.member.dto.user.UserRegisterRequest;
import com.osis.tempo_backend.member.dto.user.UserResponse;
import com.osis.tempo_backend.member.service.AuthService;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

// @RestController: HTTP 요청을 받아 반환 객체를 JSON 응답으로 변환하는 진입점이다.
// @RequestMapping: 이 클래스의 모든 API에 공통 경로를 지정한다.
@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;

    // 생성자 주입: Spring이 등록한 AuthService를 전달받아 업무 처리를 위임한다.
    public AuthController(AuthService authService){
        this.authService = authService;
    }

    // @PostMapping: POST /api/auth/register 요청을 연결한다.
    // @ResponseStatus: 가입 성공 시 HTTP 201 Created를 반환한다.
    // @RequestBody: 요청 JSON을 UserRegisterRequest DTO로 변환한다.
    // 인증 요청은 먼저 SecurityFilterChain의 접근 정책과 CSRF 검사를 통과해야 한다.
    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public UserResponse register(@RequestBody UserRegisterRequest request){
        return authService.register(request);
    }
}
