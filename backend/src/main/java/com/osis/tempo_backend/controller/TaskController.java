package com.osis.tempo_backend.controller;

import com.osis.tempo_backend.dto.TaskRequest;
import com.osis.tempo_backend.dto.TaskResponse;
import com.osis.tempo_backend.service.TaskService;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.config.Task;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api")
public class TaskController {
    private final TaskService taskService;

    public TaskController(TaskService taskService){
        this.taskService = taskService;
    }

    //  전체 Task 조회
    @GetMapping
    public List<TaskResponse> getTasks(){
        return this.taskService.getTasks();
    }

    //  개별 Task 조회
    @GetMapping("/{id}")
    public TaskResponse getTask(@PathVariable("id")UUID id){
        return taskService.getTask(id);
    }

    // Task 등록
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public TaskResponse createTask(@RequestBody TaskRequest request) {
        return taskService.createTask(request);
    }
}