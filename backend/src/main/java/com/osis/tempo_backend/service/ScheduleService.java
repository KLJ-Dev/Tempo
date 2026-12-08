package com.osis.tempo_backend.service;

import com.osis.tempo_backend.dto.ScheduleRequest;
import com.osis.tempo_backend.dto.ScheduleResponse;
import com.osis.tempo_backend.dto.TaskRequest;
import com.osis.tempo_backend.dto.TaskResponse;
import com.osis.tempo_backend.model.Schedule;
import com.osis.tempo_backend.model.Task;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Service
public class ScheduleService {

    private final List<Schedule> schedules = new ArrayList<>();

    public ScheduleService() {
        schedules.add(new Schedule(UUID.randomUUID(), false, "상", LocalDate.now(),
                "Spring Boot 백엔드 개발", "", null));
    }

    // 메모리 저장 기간에는 읽기, 쓰기, 계층 검증을 함께 동기화한다.
    public synchronized List<ScheduleResponse> getSchedules() {
        List<ScheduleResponse> responses = new ArrayList<>();
        for (Schedule schedule : schedules) {
            responses.add(toResponse(schedule));
        }
        return responses;
    }

    public synchronized ScheduleResponse getSchedule(UUID id) {
        return toResponse(findSchedule(id));
    }

    public synchronized ScheduleResponse createSchedule(ScheduleRequest request) {
        validateRequest(request, null);
        Schedule schedule = new Schedule(UUID.randomUUID(), request.isCompleted(),
                normalizePriority(request.getPriority()), request.getDueDate(),
                request.getContent().trim(), normalizeNote(request.getNote()),
                request.getParentId());
        schedules.add(schedule);
        return toResponse(schedule);
    }

    // PUT: ID를 유지하고 나머지 필드를 전체 교체한다.
    public synchronized ScheduleResponse updateSchedule(UUID id, ScheduleRequest request) {
        Schedule schedule = findSchedule(id);
        validateRequest(request, id);

        schedule.setCompleted(request.isCompleted());
        schedule.setPriority(normalizePriority(request.getPriority()));
        schedule.setDueDate(request.getDueDate());
        schedule.setContent(request.getContent().trim());
        schedule.setNote(normalizeNote(request.getNote()));
        schedule.setParentId(request.getParentId());
        return toResponse(schedule);
    }

    // 직계 하위 Schedule는 삭제하지 않고 삭제 대상의 상위로 이동한다.
    public synchronized void deleteSchedule(UUID id) {
        Schedule schedule = findSchedule(id);
        for (Schedule child : schedules) {
            if (id.equals(child.getParentId())) {
                child.setParentId(schedule.getParentId());
            }
        }
        schedules.remove(schedule);
    }

    private Schedule findSchedule(UUID id) {
        for (Schedule schedule : schedules) {
            if (schedule.getId().equals(id)) {
                return schedule;
            }
        }
        throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Schedule not found");
    }

    private void validateRequest(ScheduleRequest request, UUID id) {
        if (request == null || request.getContent() == null || request.getContent().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Schedule content is required");
        }

        String priority = normalizePriority(request.getPriority());
        if (!"상".equals(priority) && !"중".equals(priority) && !"하".equals(priority)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid Schedule priority");
        }

        // 상위 Schedule 경로에 자기 자신이 포함되면 순환 관계이다.
        UUID parentId = request.getParentId();
        while (parentId != null) {
            if (parentId.equals(id)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Circular Schedule hierarchy");
            }
            Schedule parent = null;
            for (Schedule candidate : schedules) {
                if (candidate.getId().equals(parentId)) {
                    parent = candidate;
                    break;
                }
            }
            if (parent == null) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Parent Schedule not found");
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

    private ScheduleResponse toResponse(Schedule schedule) {
        return new ScheduleResponse(schedule.getId(), schedule.isCompleted(), schedule.getPriority(),
                schedule.getDueDate(), schedule.getContent(), schedule.getNote(), schedule.getParentId());
    }
}
