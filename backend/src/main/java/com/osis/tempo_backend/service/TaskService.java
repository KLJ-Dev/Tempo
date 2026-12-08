package com.osis.tempo_backend.service;

import com.osis.tempo_backend.model.Task;
import com.osis.tempo_backend.event.TaskDeletedEvent;
import org.springframework.context.ApplicationEventPublisher;
import com.osis.tempo_backend.dto.TaskResponse;
import com.osis.tempo_backend.dto.TaskRequest;

import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Service
public class TaskService {

    private final List<Task> tasks = new ArrayList<>();

    private final ApplicationEventPublisher eventPublisher;

    public TaskService(ApplicationEventPublisher eventPublisher) {
        this.eventPublisher = eventPublisher;
        tasks.add(new Task(UUID.randomUUID(), false, "상", LocalDate.now(),
                "Spring Boot 백엔드 개발", "", null));
    }

    // 메모리 저장 기간에는 읽기, 쓰기, 계층 검증을 함께 동기화한다.
    public synchronized List<TaskResponse> getTasks() {
        List<TaskResponse> responses = new ArrayList<>();
        for (Task task : tasks) {
            responses.add(toResponse(task));
        }
        return responses;
    }

    public synchronized TaskResponse getTask(UUID id) {
        return toResponse(findTask(id));
    }

    public synchronized TaskResponse createTask(TaskRequest request) {
        validateRequest(request, null);
        Task task = new Task(UUID.randomUUID(), request.isCompleted(),
                normalizePriority(request.getPriority()), request.getDueDate(),
                request.getContent().trim(), normalizeNote(request.getNote()),
                request.getParentId());
        tasks.add(task);
        return toResponse(task);
    }

    // PUT: ID를 유지하고 나머지 필드를 전체 교체한다.
    public synchronized TaskResponse updateTask(UUID id, TaskRequest request) {
        Task task = findTask(id);
        validateRequest(request, id);

        task.setCompleted(request.isCompleted());
        task.setPriority(normalizePriority(request.getPriority()));
        task.setDueDate(request.getDueDate());
        task.setContent(request.getContent().trim());
        task.setNote(normalizeNote(request.getNote()));
        task.setParentId(request.getParentId());
        return toResponse(task);
    }

    // 직계 하위 Task는 삭제하지 않고 삭제 대상의 상위로 이동한다.
    public synchronized void deleteTask(UUID id) {
        Task task = findTask(id);
        for (Task child : tasks) {
            if (id.equals(child.getParentId())) {
                child.setParentId(task.getParentId());
            }
        }
        tasks.remove(task);
        eventPublisher.publishEvent(new TaskDeletedEvent(id));
    }

    private Task findTask(UUID id) {
        for (Task task : tasks) {
            if (task.getId().equals(id)) {
                return task;
            }
        }
        throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Task not found");
    }

    private void validateRequest(TaskRequest request, UUID id) {
        if (request == null || request.getContent() == null || request.getContent().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Task content is required");
        }

        String priority = normalizePriority(request.getPriority());
        if (!"상".equals(priority) && !"중".equals(priority) && !"하".equals(priority)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid Task priority");
        }

        // 상위 Task 경로에 자기 자신이 포함되면 순환 관계이다.
        UUID parentId = request.getParentId();
        while (parentId != null) {
            if (parentId.equals(id)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Circular Task hierarchy");
            }
            Task parent = null;
            for (Task candidate : tasks) {
                if (candidate.getId().equals(parentId)) {
                    parent = candidate;
                    break;
                }
            }
            if (parent == null) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Parent Task not found");
            }
            parentId = parent.getParentId();
        }
    }

    private String normalizePriority(String priority) {
        return priority == null || priority.isBlank() ? "중" : priority.trim();
    }

    private String normalizeNote(String note) {
        return note == null ? "" : note;
    }

    private TaskResponse toResponse(Task task) {
        return new TaskResponse(task.getId(), task.isCompleted(), task.getPriority(),
                task.getDueDate(), task.getContent(), task.getNote(), task.getParentId());
    }
}
