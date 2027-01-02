package com.osis.tempo_backend.workspace.dto;

import java.util.List;
import java.util.UUID;

// 배치/설정과 실제 일정·표 데이터를 분리한 HTTP 계약. JSON 문자열은 유연한 설정/셀 값만 포함한다.
public final class WorkspaceDtos {
    private WorkspaceDtos() {}
    public record Preferences(String preferences) {}
    public record Document(long revision, String layout, List<Template> templates) {}
    public record Template(String id, String type, int x, int y, int width, int height, String settings,
                           List<Entry> entries, List<String> columns, List<Row> rows) {}
    public record Entry(String date, UUID id, String memo) {}
    public record Row(UUID id, String date, String values) {}
}
