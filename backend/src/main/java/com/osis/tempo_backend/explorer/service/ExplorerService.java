package com.osis.tempo_backend.explorer.service;

import com.osis.tempo_backend.chapter.entity.ChapterEntity;
import com.osis.tempo_backend.chapter.repository.ChapterRepository;
import com.osis.tempo_backend.folder.entity.FolderEntity;
import com.osis.tempo_backend.folder.repository.FolderRepository;
import com.osis.tempo_backend.moment.entity.MomentEntity;
import com.osis.tempo_backend.moment.repository.MomentRepository;
import com.osis.tempo_backend.member.repository.UserRepository;
import com.osis.tempo_backend.member.service.AuthService;
import com.osis.tempo_backend.member.entity.UserEntity;
import com.osis.tempo_backend.explorer.dto.ExplorerDtos.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.AuthenticationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import java.util.*;

// 하나의 트랜잭션에서 사용자 소유 트리 전체의 계층과 형제 순서를 관리한다.
@Service
public class ExplorerService {
    private final ChapterRepository chapters;
    private final FolderRepository folders;
    private final MomentRepository moments;
    private final UserRepository users;
    private final AuthService auth;

    public ExplorerService(ChapterRepository chapters, FolderRepository folders, MomentRepository moments,
                           UserRepository users, AuthService auth) {
        this.chapters = chapters;
        this.folders = folders;
        this.moments = moments;
        this.users = users;
        this.auth = auth;
    }

    private static UUID id(ChapterEntity entity) { return entity == null ? null : entity.getId(); }
    private static UUID id(FolderEntity entity) { return entity == null ? null : entity.getId(); }
    private record Node(ChapterEntity chapter, FolderEntity folder, MomentEntity moment) {
        Item item() {
            if (this.chapter != null) return new Item(this.chapter.getId(), Type.CHAPTER, null, this.chapter.getName(), this.chapter.getSortOrder());
            if (this.folder != null) return new Item(this.folder.getId(), Type.FOLDER,
                    this.folder.getParentFolder() == null ? id(this.folder.getChapter()) : id(this.folder.getParentFolder()),
                    this.folder.getName(), this.folder.getSortOrder());
            return new Item(this.moment.getId(), Type.MOMENT,
                    this.moment.getFolder() == null ? id(this.moment.getChapter()) : id(this.moment.getFolder()),
                    this.moment.getTitle(), this.moment.getSortOrder());
        }
        ChapterEntity scope() { return this.chapter != null ? this.chapter : this.folder != null ? this.folder.getChapter() : this.moment.getChapter(); }
        void order(int order) {
            if (this.item().sortOrder() == order) return;
            if (this.chapter != null) this.chapter.updateSortOrder(order);
            else if (this.folder != null) this.folder.updateSortOrder(order);
            else this.moment.updateSortOrder(order);
        }
        void rename(String name) {
            if (this.chapter != null) this.chapter.updateName(name);
            else if (this.folder != null) this.folder.updateName(name);
            else this.moment.updateTitle(name);
        }
    }

    private UUID owner(String email, boolean write) {
        UUID id;
        try { id = this.auth.currentUser(email).id(); }
        catch (AuthenticationException ex) { throw new ResponseStatusException(HttpStatus.UNAUTHORIZED); }
        if (write && this.chapters.lockOwner(id) == null) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        return id;
    }

    private Map<UUID, Node> load(UUID owner) {
        Map<UUID, Node> nodes = new HashMap<>();
        this.chapters.findByUser_IdOrderBySortOrderAscIdAsc(owner).forEach(c -> this.add(nodes, new Node(c, null, null)));
        this.folders.findByUser_Id(owner).forEach(f -> this.add(nodes, new Node(null, f, null)));
        this.moments.findByUser_Id(owner).forEach(m -> this.add(nodes, new Node(null, null, m)));
        return nodes;
    }
    private void add(Map<UUID, Node> nodes, Node node) {
        if (nodes.putIfAbsent(node.item().id(), node) != null)
            throw new ResponseStatusException(HttpStatus.CONFLICT, "항목 ID 충돌입니다.");
    }
    private Map<UUID, Item> items(Map<UUID, Node> nodes) {
        Map<UUID, Item> result = new HashMap<>();
        nodes.forEach((id, node) -> result.put(id, node.item()));
        return result;
    }
    private List<Item> response(Map<UUID, Node> nodes) {
        return nodes.values().stream().map(Node::item)
                .sorted(Comparator.comparing(Item::parentId, Comparator.nullsFirst(Comparator.naturalOrder()))
                        .thenComparingInt(Item::sortOrder).thenComparing(Item::type).thenComparing(Item::id)).toList();
    }
    private Node require(Map<UUID, Node> nodes, UUID id) {
        Node node = nodes.get(id);
        if (node == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "항목을 찾을 수 없습니다.");
        return node;
    }
    private String name(String value) {
        if (value == null || value.isBlank() || value.strip().length() > 100)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "이름은 1~100자여야 합니다.");
        return value.strip();
    }
    private UserEntity user(UUID owner) {
        return this.users.findById(owner).orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
    }
    private Node createNode(UserEntity user, Type type, Node parent, String name) {
        ChapterEntity scope = parent == null ? null : parent.scope();
        FolderEntity folder = parent == null ? null : parent.folder();
        return switch (type) {
            case CHAPTER -> new Node(this.chapters.save(new ChapterEntity(user, name, 0)), null, null);
            case FOLDER -> new Node(null, this.folders.save(new FolderEntity(user, scope, folder, name, 0)), null);
            case MOMENT -> new Node(null, null, this.moments.save(new MomentEntity(user, scope, folder, name, 0)));
        };
    }
    private List<UUID> siblingIds(Map<UUID, Node> nodes, UUID parent) {
        return ExplorerTree.siblings(this.items(nodes).values(), parent).stream().map(Item::id).toList();
    }
    private void order(Map<UUID, Node> nodes, List<UUID> order) {
        for (int i = 0; i < order.size(); i++) this.require(nodes, order.get(i)).order(i);
    }
    private void validate(Map<UUID, Node> nodes, Type type, UUID id, UUID parent) {
        try { ExplorerTree.validateParent(this.items(nodes), type, id, parent); }
        catch (NoSuchElementException ex) { throw new ResponseStatusException(HttpStatus.NOT_FOUND, ex.getMessage()); }
        catch (IllegalArgumentException ex) { throw new ResponseStatusException(HttpStatus.BAD_REQUEST, ex.getMessage()); }
    }

    @Transactional(readOnly = true, isolation = org.springframework.transaction.annotation.Isolation.REPEATABLE_READ)
    public List<Item> list(String email) { return this.response(this.load(this.owner(email, false))); }

    @Transactional
    public Item create(String email, CreateRequest request) {
        UUID owner = this.owner(email, true);
        Map<UUID, Node> nodes = this.load(owner);
        if (request == null || request.type() == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        this.validate(nodes, request.type(), null, request.parentId());
        String defaultName = switch (request.type()) { case CHAPTER -> "새 챕터"; case FOLDER -> "새 폴더"; case MOMENT -> "새 모먼트"; };
        List<UUID> order = new ArrayList<>(this.siblingIds(nodes, request.parentId()));
        Node parent = request.parentId() == null ? null : this.require(nodes, request.parentId());
        Node fresh = this.createNode(this.user(owner), request.type(), parent, request.name() == null ? defaultName : this.name(request.name()));
        this.add(nodes, fresh);
        order.addFirst(fresh.item().id());
        this.order(nodes, order);
        return fresh.item();
    }

    @Transactional
    public Item rename(String email, UUID id, RenameRequest request) {
        Node node = this.require(this.load(this.owner(email, true)), id);
        node.rename(this.name(request == null ? null : request.name()));
        return node.item();
    }

    @Transactional
    public void delete(String email, UUID id) {
        Map<UUID, Node> nodes = this.load(this.owner(email, true));
        Node node = this.require(nodes, id);
        if (!this.siblingIds(nodes, id).isEmpty())
            throw new ResponseStatusException(HttpStatus.CONFLICT, "하위 항목이 있는 항목은 삭제할 수 없습니다.");
        UUID parent = node.item().parentId();
        if (node.chapter() != null) this.chapters.delete(node.chapter());
        else if (node.folder() != null) this.folders.delete(node.folder());
        else this.moments.delete(node.moment());
        nodes.remove(id);
        this.order(nodes, this.siblingIds(nodes, parent));
    }

    // Folder 이동의 모든 후손에 Chapter 범위를 함께 적용한다.
    private void relocate(Map<UUID, Node> nodes, Node node, Node parent) {
        ChapterEntity scope = parent == null ? null : parent.scope();
        FolderEntity folder = parent == null ? null : parent.folder();
        if (node.chapter() != null) return;
        if (node.moment() != null) { node.moment().relocate(scope, folder); return; }
        node.folder().relocate(scope, folder);
        Map<UUID, List<Node>> children = new HashMap<>();
        for (Node child : nodes.values()) {
            UUID p = child.item().parentId();
            if (p != null) children.computeIfAbsent(p, key -> new ArrayList<>()).add(child);
        }
        Deque<Node> pending = new ArrayDeque<>();
        pending.add(node);
        Set<UUID> visited = new HashSet<>();
        while (!pending.isEmpty()) {
            Node current = pending.removeFirst();
            if (!visited.add(current.item().id())) throw new ResponseStatusException(HttpStatus.CONFLICT, "기존 트리에 순환이 존재합니다.");
            for (Node child : children.getOrDefault(current.item().id(), List.of())) {
                if (child.folder() != null) {
                    child.folder().relocate(scope, current.folder());
                    pending.add(child);
                } else if (child.moment() != null) child.moment().relocate(scope, current.folder());
                else throw new ResponseStatusException(HttpStatus.CONFLICT, "잘못된 하위 챕터입니다.");
            }
        }
    }

    @Transactional
    public List<Item> drop(String email, DropRequest request) {
        UUID owner = this.owner(email, true);
        Map<UUID, Node> nodes = this.load(owner);
        ExplorerTree.DropPlan plan;
        try { plan = ExplorerTree.plan(this.items(nodes), request); }
        catch (NoSuchElementException ex) { throw new ResponseStatusException(HttpStatus.NOT_FOUND, ex.getMessage()); }
        catch (IllegalArgumentException ex) { throw new ResponseStatusException(HttpStatus.BAD_REQUEST, ex.getMessage()); }
        Node source = this.require(nodes, request.sourceId());
        UUID oldParent = source.item().parentId();
        Node parent = plan.parentId() == null ? null : this.require(nodes, plan.parentId());
        List<UUID> order = new ArrayList<>(plan.order());
        if (plan.merge()) {
            Node target = this.require(nodes, request.targetId());
            Node group = this.createNode(this.user(owner), Type.FOLDER, parent, "새 폴더");
            this.add(nodes, group);
            UUID groupId = group.item().id();
            this.relocate(nodes, target, group);
            this.relocate(nodes, source, group);
            this.order(nodes, List.of(target.item().id(), source.item().id()));
            order.set(order.indexOf(target.item().id()), groupId);
        } else this.relocate(nodes, source, parent);
        this.order(nodes, order);
        if (!Objects.equals(oldParent, plan.parentId())) this.order(nodes, this.siblingIds(nodes, oldParent));
        return this.response(nodes);
    }
}
