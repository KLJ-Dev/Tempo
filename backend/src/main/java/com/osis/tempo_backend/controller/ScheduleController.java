package com.osis.tempo_backend.controller;

import com.osis.tempo_backend.dto.ScheduleRequest;
import com.osis.tempo_backend.dto.ScheduleResponse;
import com.osis.tempo_backend.service.ScheduleService;
import org.springframework.http.HttpStatus;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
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
    public List<ScheduleResponse> getSchedules(
            @RequestParam(name = "view", required = false) String view,
            @RequestParam(name = "date", required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @RequestParam(name = "from", required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(name = "to", required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(name = "year", required = false) Integer year,
            @RequestParam(name = "month", required = false) Integer month,
            @RequestParam(name = "taskId", required = false) UUID taskId) {
        return scheduleService.getSchedules(view, date, from, to, year, month, taskId);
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
