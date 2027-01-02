package com.osis.tempo_backend.explorer.dto;

import java.util.UUID;

// parentId=null은 내 공간의 루트. type은 실제 엔티티 종류만 허용한다.
public final class ExplorerDtos {
    private ExplorerDtos() {}
    public enum Type { CHAPTER, FOLDER, MOMENT }
    public enum Zone { BEFORE, AFTER, INSIDE, BACKGROUND }
    public record Item(UUID id, Type type, UUID parentId, String name, int sortOrder) {}
    public record CreateRequest(Type type, UUID parentId, String name) {}
    public record RenameRequest(String name) {}
    public record DropRequest(UUID sourceId, UUID targetId, Zone zone, UUID backgroundParentId) {}
}
