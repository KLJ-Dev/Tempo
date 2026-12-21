package com.osis.tempo_backend.member.controller;

import com.osis.tempo_backend.member.dto.user.UserRegisterRequest;
import com.osis.tempo_backend.member.dto.user.UserResponse;
import com.osis.tempo_backend.member.service.AuthService;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService){
        this.authService = authService;
    }

    // 회원가입
    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public UserResponse register(@RequestBody UserRegisterRequest request){
        return authService.register(request);
    }
}
