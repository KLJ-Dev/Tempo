package com.osis.tempo_backend.explorer.service;

import com.osis.tempo_backend.explorer.dto.ExplorerDtos.*;
import java.util.*;

// 순수 트리 규칙. 서버와 UI의 before/after/inside/background 의미를 일치시킨다.
public final class ExplorerTree {
    private ExplorerTree() {}
    public record DropPlan(UUID parentId, List<UUID> order, boolean merge) {}
    public static List<Item> siblings(Collection<Item> items, UUID parent) {
        return items.stream().filter(i -> Objects.equals(i.parentId(), parent))
                .sorted(Comparator.comparingInt(Item::sortOrder).thenComparing(Item::type).thenComparing(Item::id)).toList();
    }
    public static DropPlan plan(Map<UUID, Item> items, DropRequest request) {
        if (request == null || request.sourceId() == null || request.zone() == null)
            throw new IllegalArgumentException("이동 요청이 올바르지 않습니다.");
        Item source = require(items, request.sourceId());
        Item target = request.targetId() == null ? null : require(items, request.targetId());
        Zone zone = request.zone();
        if ((zone == Zone.BACKGROUND) != (target == null) ||
                (zone != Zone.BACKGROUND && request.backgroundParentId() != null) ||
                (target != null && target.id().equals(source.id())))
            throw new IllegalArgumentException("이동 대상이 올바르지 않습니다.");
        boolean merge = zone == Zone.INSIDE && target.type() == Type.MOMENT;
        if (merge && source.type() != Type.MOMENT)
            throw new IllegalArgumentException("모먼트끼리만 폴더로 묶을 수 있습니다.");
        UUID parent = switch (zone) {
            case BACKGROUND -> request.backgroundParentId();
            case INSIDE -> merge ? target.parentId() : target.id();
            case BEFORE, AFTER -> target.parentId();
        };
        validateParent(items, source.type(), source.id(), parent);
        List<UUID> order = new ArrayList<>(siblings(items.values(), parent).stream().map(Item::id).filter(id -> !id.equals(source.id())).toList());
        if (!merge) {
            int index = switch (zone) {
                case BEFORE -> order.indexOf(target.id());
                case AFTER -> order.indexOf(target.id()) + 1;
                default -> order.size();
            };
            order.add(index, source.id());
        }
        return new DropPlan(parent, List.copyOf(order), merge);
    }
    public static void validateParent(Map<UUID, Item> items, Type type, UUID id, UUID parent) {
        if (type == null || (type == Type.CHAPTER && parent != null))
            throw new IllegalArgumentException("챕터는 최상위에만 둘 수 있습니다.");
        Set<UUID> visited = new HashSet<>();
        while (parent != null) {
            Item node = require(items, parent);
            if (node.type() == Type.MOMENT || parent.equals(id) || !visited.add(parent))
                throw new IllegalArgumentException("모먼트 아래 배치 또는 순환 참조는 허용되지 않습니다.");
            parent = node.parentId();
        }
    }
    public static Item require(Map<UUID, Item> items, UUID id) {
        Item result = items.get(id);
        if (result == null) throw new NoSuchElementException("항목을 찾을 수 없습니다.");
        return result;
    }
}
