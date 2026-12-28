package com.osis.tempo_backend.chapter.dto;

// 신규 Chapter 생성 요청. 소유자와 순서는 서버에서 결정한다.
public record ChapterCreateRequest(String name) {
}
