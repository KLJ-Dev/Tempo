package com.osis.tempo_backend.chapter.dto;

import java.time.OffsetDateTime;
import java.util.UUID;

// Entity를 직접 노출하지 않고 필요한 필드만 반환한다.
public record ChapterResponse(UUID id, String name, int sortOrder,
                              OffsetDateTime createdAt, OffsetDateTime updatedAt) {
}
