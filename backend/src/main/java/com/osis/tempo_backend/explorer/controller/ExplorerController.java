package com.osis.tempo_backend.explorer.controller;

import com.osis.tempo_backend.explorer.dto.ExplorerDtos.*;
import com.osis.tempo_backend.explorer.service.ExplorerService;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.util.UUID;

// 세션 인증 회원의 통합 탐색기. 사용자 ID를 요청에서 받지 않는다.
@RestController
@RequestMapping("/api/explorer")
public class ExplorerController {
    private final ExplorerService explorer;
    public ExplorerController(ExplorerService explorer) { this.explorer = explorer; }
    @GetMapping
    public List<Item> list(Authentication auth) { return this.explorer.list(auth.getName()); }
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Item create(Authentication auth, @RequestBody CreateRequest request) { return this.explorer.create(auth.getName(), request); }
    @PatchMapping("/{id}")
    public Item rename(Authentication auth, @PathVariable UUID id, @RequestBody RenameRequest request) { return this.explorer.rename(auth.getName(), id, request); }
    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(Authentication auth, @PathVariable UUID id) { this.explorer.delete(auth.getName(), id); }
    @PostMapping("/drop")
    public List<Item> drop(Authentication auth, @RequestBody DropRequest request) { return this.explorer.drop(auth.getName(), request); }
}
