package com.osis.tempo_backend.controller;

import com.osis.tempo_backend.dto.ScheduleRequest;
import com.osis.tempo_backend.dto.ScheduleResponse;
import com.osis.tempo_backend.service.ScheduleService;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/schedules")
public class ScheduleController {
    private final ScheduleService scheduleService;

    public ScheduleController(ScheduleService scheduleService) {
        this.scheduleService = scheduleService;
    }

    @GetMapping
    public List<ScheduleResponse> getSchedules() {
        return scheduleService.getSchedules();
    }

    @GetMapping("/{id}")
    public ScheduleResponse getSchedule(@PathVariable("id") UUID id) {
        return scheduleService.getSchedule(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ScheduleResponse createSchedule(@RequestBody ScheduleRequest request) {
        return scheduleService.createSchedule(request);
    }

    @PutMapping("/{id}")
    public ScheduleResponse updateSchedule(@PathVariable("id") UUID id,
                                   @RequestBody ScheduleRequest request) {
        return scheduleService.updateSchedule(id, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteSchedule(@PathVariable("id") UUID id) {
        scheduleService.deleteSchedule(id);
    }
}
