package com.osis.tempo_backend.explorer.service;

import com.osis.tempo_backend.explorer.dto.ExplorerDtos.*;
import com.osis.tempo_backend.member.dto.user.UserRegisterRequest;
import com.osis.tempo_backend.member.service.AuthService;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;

// 반드시 별도 테스트 DB에서만 실행. 모든 테스트 데이터는 롤백한다.
@SpringBootTest
@Transactional
@EnabledIfEnvironmentVariable(named = "TEMPO_EXPLORER_INTEGRATION_TEST", matches = "true")
class ExplorerIntegrationTest {
    @Autowired ExplorerService explorer;
    @Autowired AuthService auth;
    @Autowired EntityManager em;
    @Autowired JdbcTemplate jdbc;

    private String register() {
        String email = UUID.randomUUID() + "@example.test";
        this.auth.register(new UserRegisterRequest(email, "TestPassword123!", "Explorer test"));
        this.em.flush();
        return email;
    }
    private void checkSql() {
        this.em.flush();
        this.jdbc.execute("SET CONSTRAINTS ALL IMMEDIATE");
        this.jdbc.execute("SET CONSTRAINTS ALL DEFERRED");
        this.em.clear();
    }

    @Test void rootsMixedOrderingSubtreeMoveAndGroupingPersist() {
        String email = this.register();
        String other = this.register();
        Item chapter = this.explorer.create(email, new CreateRequest(Type.CHAPTER, null, "Chapter"));
        Item folder = this.explorer.create(email, new CreateRequest(Type.FOLDER, chapter.id(), "Folder"));
        Item child = this.explorer.create(email, new CreateRequest(Type.FOLDER, folder.id(), "Child"));
        Item nested = this.explorer.create(email, new CreateRequest(Type.MOMENT, child.id(), "Nested"));
        Item root = this.explorer.create(email, new CreateRequest(Type.MOMENT, null, "Root"));
        this.checkSql();
        assertTrue(this.explorer.list(other).isEmpty());
        assertEquals(List.of(root.id(),chapter.id()), ExplorerTree.siblings(this.explorer.list(email),null).stream().map(Item::id).toList());
        this.explorer.drop(email,new DropRequest(folder.id(),null,Zone.BACKGROUND,null));
        this.checkSql();
        assertNull(this.jdbc.queryForObject("SELECT chapter_id FROM folders WHERE id=?", UUID.class, child.id()));
        assertNull(this.jdbc.queryForObject("SELECT chapter_id FROM moments WHERE id=?", UUID.class, nested.id()));
        this.explorer.drop(email,new DropRequest(folder.id(),chapter.id(),Zone.INSIDE,null));
        this.checkSql();
        assertEquals(chapter.id(),this.jdbc.queryForObject("SELECT chapter_id FROM moments WHERE id=?", UUID.class,nested.id()));
        this.explorer.drop(email,new DropRequest(root.id(),nested.id(),Zone.INSIDE,null));
        this.checkSql();
        List<Item> items = this.explorer.list(email);
        Item group = ExplorerTree.siblings(items,child.id()).getFirst();
        assertEquals(Type.FOLDER,group.type());
        assertEquals(List.of(nested.id(),root.id()),ExplorerTree.siblings(items,group.id()).stream().map(Item::id).toList());
    }
}
