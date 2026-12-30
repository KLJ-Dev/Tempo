package com.osis.tempo_backend.moment.controller;

import com.osis.tempo_backend.moment.dto.MomentCreateRequest;
import com.osis.tempo_backend.moment.dto.MomentResponse;
import com.osis.tempo_backend.moment.dto.MomentUpdateRequest;
import com.osis.tempo_backend.moment.service.MomentService;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

// HTTP 요청을 MomentService에 전달한다. Authentication은 Spring Security가 세션에서 복원한다.
@RestController
@RequestMapping("/api/chapters/{chapterId}/moments")
public class MomentController {
    private final MomentService momentService;

    public MomentController(MomentService momentService) {
        this.momentService = momentService;
    }

    @GetMapping
    public List<MomentResponse> getMoments(Authentication authentication, @PathVariable UUID chapterId) {
        return this.momentService.getMoments(authentication.getName(), chapterId);
    }

    @GetMapping("/{id}")
    public MomentResponse getMoment(Authentication authentication, @PathVariable UUID chapterId, @PathVariable UUID id) {
        return this.momentService.getMoment(authentication.getName(), chapterId, id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public MomentResponse createMoment(Authentication authentication, @PathVariable UUID chapterId,
                                       @RequestBody MomentCreateRequest request) {
        return this.momentService.createMoment(authentication.getName(), chapterId, request);
    }

    @PatchMapping("/{id}")
    public MomentResponse updateMoment(Authentication authentication, @PathVariable UUID chapterId,
                                       @PathVariable UUID id, @RequestBody MomentUpdateRequest request) {
        return this.momentService.updateMoment(authentication.getName(), chapterId, id, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteMoment(Authentication authentication, @PathVariable UUID chapterId, @PathVariable UUID id) {
        this.momentService.deleteMoment(authentication.getName(), chapterId, id);
    }
}
