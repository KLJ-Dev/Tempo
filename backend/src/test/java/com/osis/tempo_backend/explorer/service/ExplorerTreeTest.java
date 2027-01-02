package com.osis.tempo_backend.explorer.service;

import com.osis.tempo_backend.explorer.dto.ExplorerDtos.*;
import org.junit.jupiter.api.Test;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;

class ExplorerTreeTest {
    private final UUID chapter = UUID.randomUUID(), folder = UUID.randomUUID(), child = UUID.randomUUID(),
            root = UUID.randomUUID(), moment = UUID.randomUUID(), nested = UUID.randomUUID();
    private Map<UUID,Item> tree() {
        return Map.of(chapter,new Item(chapter,Type.CHAPTER,null,"Chapter",1),
                folder,new Item(folder,Type.FOLDER,chapter,"Folder",0),
                child,new Item(child,Type.FOLDER,folder,"Child",0),
                root,new Item(root,Type.FOLDER,null,"Root",0),
                moment,new Item(moment,Type.MOMENT,null,"Moment",2),
                nested,new Item(nested,Type.MOMENT,child,"Nested",0));
    }
    @Test void mixedRootOrderAndInsert() {
        assertEquals(List.of(root,chapter,moment),ExplorerTree.siblings(tree().values(),null).stream().map(Item::id).toList());
        var plan=ExplorerTree.plan(tree(),new DropRequest(moment,chapter,Zone.BEFORE,null));
        assertEquals(List.of(root,moment,chapter),plan.order());
    }
    @Test void crossChapterAndRootMoves() {
        assertEquals(root,ExplorerTree.plan(tree(),new DropRequest(folder,root,Zone.INSIDE,null)).parentId());
        assertNull(ExplorerTree.plan(tree(),new DropRequest(folder,null,Zone.BACKGROUND,null)).parentId());
        assertEquals(chapter,ExplorerTree.plan(tree(),new DropRequest(moment,chapter,Zone.INSIDE,null)).parentId());
    }
    @Test void groupMomentsAtTargetParent() {
        var plan=ExplorerTree.plan(tree(),new DropRequest(moment,nested,Zone.INSIDE,null));
        assertTrue(plan.merge());
        assertEquals(child,plan.parentId());
        assertEquals(List.of(nested),plan.order());
    }
    @Test void rejectInvalidMovement() {
        for(var req:List.of(new DropRequest(chapter,root,Zone.INSIDE,null),
                new DropRequest(folder,child,Zone.INSIDE,null),
                new DropRequest(folder,nested,Zone.INSIDE,null),
                new DropRequest(moment,moment,Zone.BEFORE,null),
                new DropRequest(moment,null,Zone.BACKGROUND,nested))) {
            assertThrows(IllegalArgumentException.class,()->ExplorerTree.plan(tree(),req));
        }
        assertThrows(NoSuchElementException.class,()->ExplorerTree.plan(tree(),new DropRequest(moment,UUID.randomUUID(),Zone.BEFORE,null)));
    }
    @Test void allowRootCreationAndRejectMomentParent() {
        for(Type type:Type.values()) ExplorerTree.validateParent(tree(),type,null,null);
        assertThrows(IllegalArgumentException.class,()->ExplorerTree.validateParent(tree(),Type.CHAPTER,null,folder));
        assertThrows(IllegalArgumentException.class,()->ExplorerTree.validateParent(tree(),Type.FOLDER,null,moment));
    }
}
