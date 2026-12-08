package com.osis.tempo_backend.service;

import com.osis.tempo_backend.model.Task;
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

    public TaskService() {

        Task task = new Task(
                UUID.randomUUID(),
                false,
                "상",
                LocalDate.now(),
                "Spring Boot 백엔드 개발",
                "",
                null
        );

        tasks.add(task);
    }
    // 전체 Task 조회
    public List<TaskResponse> getTasks() {

        List<TaskResponse> responses = new ArrayList<>();

        for (Task task : tasks) {
            responses.add(toResponse(task));
        }

        return responses;
    }

    // 개별 Task 조회
    public TaskResponse getTask(UUID id) {

        for (Task task : tasks) {
            if (task.getId().equals(id)) {
                return toResponse(task);
            }
        }

        throw new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "Task not found"
        );
    }

    // Model → DTO 변환
    private TaskResponse toResponse(Task task) {

        return new TaskResponse(
                task.getId(),
                task.isCompleted(),
                task.getPriority(),
                task.getDueDate(),
                task.getContent(),
                task.getNote(),
                task.getParentId()
        );
    }

    // Task 등록
    public TaskResponse createTask(TaskRequest request) {

        Task task = new Task(
                UUID.randomUUID(),
                request.isCompleted(),
                request.getPriority(),
                request.getDueDate(),
                request.getContent(),
                request.getNote(),
                request.getParentId()
        );

        tasks.add(task);

        return toResponse(task);
    }
}
