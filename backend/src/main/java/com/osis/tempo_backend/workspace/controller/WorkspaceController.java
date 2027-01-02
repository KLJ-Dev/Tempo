package com.osis.tempo_backend.workspace.controller;

import com.osis.tempo_backend.member.dto.setting.UserSettingResponse;
import com.osis.tempo_backend.member.service.AuthService;
import com.osis.tempo_backend.member.service.UserSettingService;
import com.osis.tempo_backend.workspace.dto.WorkspaceDtos.*;
import com.osis.tempo_backend.workspace.service.WorkspaceService;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import java.util.UUID;

// 클라이언트의 userId를 받지 않고 인증된 회원의 설정과 Moment 내용만 제공한다.
@RestController
@RequestMapping("/api/workspace")
public class WorkspaceController {
    private final AuthService auth;
    private final UserSettingService settings;
    private final WorkspaceService workspace;

    public WorkspaceController(AuthService auth, UserSettingService settings, WorkspaceService workspace) {
        this.auth = auth;
        this.settings = settings;
        this.workspace = workspace;
    }
    @GetMapping("/settings")
    public UserSettingResponse settings(Authentication principal) {
        return this.settings.getUserSetting(this.auth.currentUser(principal.getName()).id());
    }
    @GetMapping("/preferences")
    public Preferences preferences(Authentication principal) { return this.workspace.preferences(principal.getName()); }
    @PutMapping("/preferences")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void preferences(Authentication principal,@RequestBody Preferences request) { this.workspace.savePreferences(principal.getName(),request); }
    @GetMapping("/moments/{id}")
    public Document moment(Authentication principal,@PathVariable UUID id) { return this.workspace.read(principal.getName(),id); }
    @PutMapping("/moments/{id}")
    public long moment(Authentication principal,@PathVariable UUID id,@RequestBody Document request) { return this.workspace.save(principal.getName(),id,request); }
    // 오류 디스패치가 /error의 접근 차단으로 바뀌지 않도록 HTTP 상태를 직접 반환한다.
    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<Void> status(ResponseStatusException exception) {
        return ResponseEntity.status(exception.getStatusCode()).build();
    }
    @ExceptionHandler(DataIntegrityViolationException.class)
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    public void invalidData() {}
}
