package com.osis.tempo_backend.member.controller;

import com.osis.tempo_backend.member.dto.user.UserResponse;
import com.osis.tempo_backend.member.dto.user.UserUpdateRequest;
import com.osis.tempo_backend.member.service.UserService;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/users")
public class UserController {

    private final UserService userService;

    public UserController(UserService userService){
        this.userService = userService;
    }

    @GetMapping("/{userId}")
    public UserResponse getUser(@PathVariable UUID userId){
        return this.userService.getUser(userId);
    }

    @PutMapping("/{userId}")
    public UserResponse updaterUser(@PathVariable UUID userId, @RequestBody UserUpdateRequest request)
    {
        return this.userService.updateUser(userId, request);
    }
}
