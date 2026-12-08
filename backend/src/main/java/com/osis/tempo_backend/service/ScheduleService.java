package com.osis.tempo_backend.service;

import com.osis.tempo_backend.dto.ScheduleRequest;
import com.osis.tempo_backend.dto.ScheduleResponse;
import com.osis.tempo_backend.event.TaskDeletedEvent;
import com.osis.tempo_backend.model.Schedule;
import org.springframework.context.event.EventListener;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Service
public class ScheduleService {

    private final List<Schedule> schedules = new ArrayList<>();
    private final TaskService taskService;
    private static final ZoneId ZONE = ZoneId.of("Asia/Seoul");

    public ScheduleService(TaskService taskService) {
        this.taskService = taskService;
    }

    public List<ScheduleResponse> getSchedules() {
        return getSchedules(null, null, null, null, null, null, null);
    }

    // Today, Upcoming, Calendar는 동일한 데이터를 조건별로 조회한다.
    public List<ScheduleResponse> getSchedules(String view, LocalDate date,
                                               LocalDate from, LocalDate to,
                                               Integer year, Integer month, UUID taskId) {
        String mode = view == null ? "all" : view;
        if (!List.of("all", "today", "upcoming").contains(mode)) {
            throw badRequest("Invalid schedule view");
        }
        boolean monthFilter = year != null || month != null;
        if (monthFilter && (year == null || month == null || year < 1 || year > 9999
                || month < 1 || month > 12)) {
            throw badRequest("Valid year and month are required together");
        }
        int dateFilters = (date == null ? 0 : 1) + (from == null && to == null ? 0 : 1)
                + (monthFilter ? 1 : 0);
        if (dateFilters > 1 || (!"all".equals(mode) && dateFilters > 0)) {
            throw badRequest("Choose one date filter");
        }
        if ((from == null) != (to == null) || (from != null && from.isAfter(to))) {
            throw badRequest("Invalid date range");
        }
        if (monthFilter) {
            YearMonth selected = YearMonth.of(year, month);
            from = selected.atDay(1);
            to = selected.atEndOfMonth();
        }

        // Task와 Schedule의 참조 변경에 동일한 잠금을 사용한다.
        synchronized (taskService) {
            LocalDate today = LocalDate.now(ZONE);
            List<ScheduleResponse> responses = new ArrayList<>();
            for (Schedule schedule : schedules) {
                LocalDate due = schedule.getDueDate();
                if (taskId != null && !taskId.equals(schedule.getTaskId())) {
                    continue;
                }
                if ("today".equals(mode) && !today.equals(due)) {
                    continue;
                }
                // 기존 UI처럼 미래 일정 및 날짜 미정 일정을 표시한다.
                if ("upcoming".equals(mode) && due != null && !due.isAfter(today)) {
                    continue;
                }
                if (date != null && !date.equals(due)) {
                    continue;
                }
                if (from != null && (due == null || due.isBefore(from) || due.isAfter(to))) {
                    continue;
                }
                responses.add(toResponse(schedule));
            }
            return responses;
        }
    }

    public ScheduleResponse getSchedule(UUID id) {
        synchronized (taskService) {
            return toResponse(findSchedule(id));
        }
    }

    public ScheduleResponse createSchedule(ScheduleRequest request) {
        synchronized (taskService) {
            validateRequest(request);
            Schedule schedule = new Schedule(UUID.randomUUID(), request.isCompleted(),
                    normalizePriority(request.getPriority()), request.getDueDate(),
                    request.getContent().trim(), normalizeNote(request.getNote()),
                    normalizeCalendarType(request.getCalendarType()),
                    lunarDate(request), isLunar(request) && request.isLeapMonth(), request.getTaskId());
            schedules.add(schedule);
            return toResponse(schedule);
        }
    }

    // PUT은 ID를 유지하며 나머지 필드를 전체 교체한다.
    public ScheduleResponse updateSchedule(UUID id, ScheduleRequest request) {
        synchronized (taskService) {
            Schedule schedule = findSchedule(id);
            validateRequest(request);
            schedule.setCompleted(request.isCompleted());
            schedule.setPriority(normalizePriority(request.getPriority()));
            schedule.setDueDate(request.getDueDate());
            schedule.setContent(request.getContent().trim());
            schedule.setNote(normalizeNote(request.getNote()));
            schedule.setCalendarType(normalizeCalendarType(request.getCalendarType()));
            schedule.setLunarDate(lunarDate(request));
            schedule.setLeapMonth(isLunar(request) && request.isLeapMonth());
            schedule.setTaskId(request.getTaskId());
            return toResponse(schedule);
        }
    }

    public void deleteSchedule(UUID id) {
        synchronized (taskService) {
            schedules.remove(findSchedule(id));
        }
    }

    // Spring의 동기 이벤트로 Task 삭제 시 일정은 유지하고 연결만 해제한다.
    @EventListener
    public void onTaskDeleted(TaskDeletedEvent event) {
        synchronized (taskService) {
            for (Schedule schedule : schedules) {
                if (event.taskId().equals(schedule.getTaskId())) {
                    schedule.setTaskId(null);
                }
            }
        }
    }

    private Schedule findSchedule(UUID id) {
        for (Schedule schedule : schedules) {
            if (schedule.getId().equals(id)) {
                return schedule;
            }
        }
        throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Schedule not found");
    }

    private void validateRequest(ScheduleRequest request) {
        if (request == null || request.getContent() == null || request.getContent().isBlank()) {
            throw badRequest("Schedule content is required");
        }
        if (!List.of("상", "중", "하").contains(normalizePriority(request.getPriority()))) {
            throw badRequest("Invalid Schedule priority");
        }

        String type = normalizeCalendarType(request.getCalendarType());
        if (!List.of("양력", "음력").contains(type)) {
            throw badRequest("Invalid calendar type");
        }
        if (isLunar(request)) {
            String lunar = lunarDate(request);
            // 음력은 Gregorian LocalDate로 검증할 수 없다. 원본 형식만 검사한다.
            // 양력 환산은 현재 프론트엔드가 담당한다.
            if (request.getDueDate() == null || lunar == null
                    || !lunar.matches("[0-9]{4}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|30)")
                    || lunar.startsWith("0000")) {
                throw badRequest("Lunar date and converted solar date are required");
            }
        }
        if (request.getTaskId() != null) {
            try {
                taskService.getTask(request.getTaskId());
            } catch (ResponseStatusException error) {
                if (HttpStatus.NOT_FOUND.equals(error.getStatusCode())) {
                    throw badRequest("Linked Task not found");
                }
                throw error;
            }
        }
    }

    private String normalizePriority(String priority) {
        return priority == null || priority.isBlank() ? "중" : priority.trim();
    }

    private String normalizeNote(String note) {
        return note == null ? "" : note;
    }

    private String normalizeCalendarType(String type) {
        return type == null || type.isBlank() ? "양력" : type.trim();
    }

    private boolean isLunar(ScheduleRequest request) {
        return "음력".equals(normalizeCalendarType(request.getCalendarType()));
    }

    private String lunarDate(ScheduleRequest request) {
        return isLunar(request) && request.getLunarDate() != null
                ? request.getLunarDate().trim() : null;
    }

    private ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }

    private ScheduleResponse toResponse(Schedule schedule) {
        return new ScheduleResponse(schedule.getId(), schedule.isCompleted(), schedule.getPriority(),
                schedule.getDueDate(), schedule.getContent(), schedule.getNote(),
                schedule.getCalendarType(), schedule.getLunarDate(), schedule.isLeapMonth(),
                schedule.getTaskId());
    }
}
