package com.osis.tempo_backend.service;

import com.osis.tempo_backend.dto.TaskRequest;
import com.osis.tempo_backend.dto.TaskResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

class TaskServiceTest {
    private TaskService service;

    @BeforeEach
    void setUp() {
        service = new TaskService(event -> {});
    }

    @Test
    void createsAndReadsTaskWithDefaults() {
        TaskResponse task = service.createTask(request("새 업무", null));
        assertEquals("중", task.getPriority());
        assertEquals("", task.getNote());
        assertNull(task.getDueDate());
        assertFalse(task.isCompleted());
        assertEquals(task.getId(), service.getTask(task.getId()).getId());
        assertTrue(service.getTasks().stream().anyMatch(t -> t.getId().equals(task.getId())));
    }

    @Test
    void updatesAllFieldsWithoutChangingId() {
        TaskResponse parent = service.createTask(request("상위", null));
        TaskResponse task = service.createTask(request("기존", null));
        TaskRequest update = request("수정", parent.getId());
        update.setCompleted(true);
        update.setPriority("상");
        update.setDueDate(LocalDate.of(2026, 12, 31));
        update.setNote("메모");
        TaskResponse result = service.updateTask(task.getId(), update);
        assertEquals(task.getId(), result.getId());
        assertTrue(result.isCompleted());
        assertEquals("상", result.getPriority());
        assertEquals(update.getDueDate(), result.getDueDate());
        assertEquals("수정", result.getContent());
        assertEquals("메모", result.getNote());
        assertEquals(parent.getId(), result.getParentId());
        assertTrue(service.getTask(task.getId()).isCompleted());
    }

    @Test
    void deletesTaskAndMovesDirectChildren() {
        TaskResponse root = service.createTask(request("상위", null));
        TaskResponse middle = service.createTask(request("중간", root.getId()));
        TaskResponse child = service.createTask(request("하위", middle.getId()));
        TaskResponse grandchild = service.createTask(request("손자", child.getId()));
        service.deleteTask(middle.getId());
        assertEquals(root.getId(), service.getTask(child.getId()).getParentId());
        assertEquals(child.getId(), service.getTask(grandchild.getId()).getParentId());
        assertStatus(HttpStatus.NOT_FOUND, () -> service.getTask(middle.getId()));
        service.deleteTask(root.getId());
        assertNull(service.getTask(child.getId()).getParentId());
    }

    @Test
    void rejectsInvalidContentPriorityAndParent() {
        assertStatus(HttpStatus.BAD_REQUEST, () -> service.createTask(request("  ", null)));
        TaskRequest invalid = request("업무", null);
        invalid.setPriority("invalid");
        assertStatus(HttpStatus.BAD_REQUEST, () -> service.createTask(invalid));
        assertStatus(HttpStatus.BAD_REQUEST, () -> service.createTask(request("업무", UUID.randomUUID())));
    }

    @Test
    void rejectsCircularHierarchyWithoutMutatingTask() {
        TaskResponse root = service.createTask(request("상위", null));
        TaskResponse child = service.createTask(request("하위", root.getId()));
        TaskResponse grandchild = service.createTask(request("손자", child.getId()));
        assertStatus(HttpStatus.BAD_REQUEST,
                () -> service.updateTask(root.getId(), request("변경", root.getId())));
        assertStatus(HttpStatus.BAD_REQUEST,
                () -> service.updateTask(root.getId(), request("변경", grandchild.getId())));
        assertEquals("상위", service.getTask(root.getId()).getContent());
        assertNull(service.getTask(root.getId()).getParentId());
    }

    @Test
    void missingTaskReturnsNotFound() {
        UUID missing = UUID.randomUUID();
        assertStatus(HttpStatus.NOT_FOUND, () -> service.getTask(missing));
        assertStatus(HttpStatus.NOT_FOUND, () -> service.updateTask(missing, request("업무", null)));
        assertStatus(HttpStatus.NOT_FOUND, () -> service.deleteTask(missing));
    }

    private TaskRequest request(String content, UUID parentId) {
        TaskRequest request = new TaskRequest();
        request.setContent(content);
        request.setParentId(parentId);
        return request;
    }

    private void assertStatus(HttpStatus expected, Runnable action) {
        ResponseStatusException error = assertThrows(ResponseStatusException.class, action::run);
        assertEquals(expected, error.getStatusCode());
    }
}
