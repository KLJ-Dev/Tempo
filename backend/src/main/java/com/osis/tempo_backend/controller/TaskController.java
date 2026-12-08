package com.osis.tempo_backend.controller;

import com.osis.tempo_backend.dto.TaskRequest;
import com.osis.tempo_backend.dto.TaskResponse;
import com.osis.tempo_backend.service.TaskService;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api")
public class TaskController {
    private final TaskService taskService;

    public TaskController(TaskService taskService) {
        this.taskService = taskService;
    }

    // 기존 조회 및 등록 URL도 유지한다.
    @GetMapping({"", "/tasks"})
    public List<TaskResponse> getTasks() {
        return taskService.getTasks();
    }

    @GetMapping({"/{id}", "/tasks/{id}"})
    public TaskResponse getTask(@PathVariable("id") UUID id) {
        return taskService.getTask(id);
    }

    @PostMapping({"", "/tasks"})
    @ResponseStatus(HttpStatus.CREATED)
    public TaskResponse createTask(@RequestBody TaskRequest request) {
        return taskService.createTask(request);
    }

    @PutMapping("/tasks/{id}")
    public TaskResponse updateTask(@PathVariable("id") UUID id,
                                   @RequestBody TaskRequest request) {
        return taskService.updateTask(id, request);
    }

    @DeleteMapping("/tasks/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteTask(@PathVariable("id") UUID id) {
        taskService.deleteTask(id);
    }
}
