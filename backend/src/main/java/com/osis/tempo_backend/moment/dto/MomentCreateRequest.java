package com.osis.tempo_backend.moment.dto;

import java.util.UUID;

// folderId가 null이면 Chapter 직속.
public record MomentCreateRequest(String title, UUID folderId) {
}
