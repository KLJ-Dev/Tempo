package com.osis.tempo_backend.controller;

import com.osis.tempo_backend.dto.ScheduleRequest;
import com.osis.tempo_backend.dto.ScheduleResponse;
import com.osis.tempo_backend.dto.TaskRequest;
import com.osis.tempo_backend.dto.TaskResponse;
import com.osis.tempo_backend.service.TaskService;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api")
public class ScheduleController {
    private final ScheduleService scheduleService;

    public ScheduleController(ScheduleService scheduleService) {
        this.scheduleService = scheduleService;
    }

    // 기존 조회 및 등록 URL도 유지한다.
    @GetMapping({"", "/schedules"})
    public List<ScheduleResponse> getSchedules() {
        return scheduleService.getSchedules();
    }

    @GetMapping({"/{id}", "/schedules/{id}"})
    public ScheduleResponse getSchedule(@PathVariable("id") UUID id) {
        return scheduleService.getSchedule(id);
    }

    @PostMapping({"", "/schedules"})
    @ResponseStatus(HttpStatus.CREATED)
    public ScheduleResponse createSchedule(@RequestBody ScheduleRequest request) {
        return scheduleService.createSchedule(request);
    }

    @PutMapping("/schedules/{id}")
    public ScheduleResponse updateSchedule(@PathVariable("id") UUID id,
                                   @RequestBody ScheduleRequest request) {
        return scheduleService.updateSchedule(id, request);
    }

    @DeleteMapping("/schedules/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteSchedule(@PathVariable("id") UUID id) {
        scheduleService.deleteSchedule(id);
    }
}
