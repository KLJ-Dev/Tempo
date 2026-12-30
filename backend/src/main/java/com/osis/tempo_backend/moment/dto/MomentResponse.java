package com.osis.tempo_backend.moment.dto;

import java.util.UUID;
import java.time.OffsetDateTime;

// 외부에는 Entity 대신 ID 및 필요 속성만 반환.
public record MomentResponse(UUID id, UUID chapterId, UUID folderId, String title, int sortOrder, OffsetDateTime createdAt, OffsetDateTime updatedAt) {
}
