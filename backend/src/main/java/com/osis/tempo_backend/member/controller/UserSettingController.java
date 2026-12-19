package com.osis.tempo_backend.member.controller;

import com.osis.tempo_backend.member.dto.setting.UserSettingResponse;
import com.osis.tempo_backend.member.dto.setting.UserSettingUpdateRequest;
import com.osis.tempo_backend.member.service.UserSettingService;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/users/{userId}/settings")
public class UserSettingController {

    private final UserSettingService userSettingService;

    public UserSettingController(UserSettingService userSettingService) {
        this.userSettingService = userSettingService;
    }

    @GetMapping
    public UserSettingResponse getUserSetting(@PathVariable("userId") UUID userId) {
        return this.userSettingService.getUserSetting(userId);
    }

    @PatchMapping
    public UserSettingResponse updateUserSetting(
            @PathVariable("userId") UUID userId,
            @RequestBody UserSettingUpdateRequest request) {
        return this.userSettingService.updateUserSetting(userId, request);
    }
}
