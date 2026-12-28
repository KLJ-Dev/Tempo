package com.osis.tempo_backend.chapter.dto;

// null인 항목은 변경하지 않는다.
public record ChapterUpdateRequest(String name, Integer sortOrder) {
}
