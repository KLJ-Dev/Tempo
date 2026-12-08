package com.osis.tempo_backend.service;

import com.osis.tempo_backend.dto.ScheduleRequest;
import com.osis.tempo_backend.dto.ScheduleResponse;
import com.osis.tempo_backend.dto.TaskRequest;
import com.osis.tempo_backend.event.TaskDeletedEvent;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

class ScheduleServiceTest {
    private TaskService tasks;
    private ScheduleService schedules;

    @BeforeEach
    void setUp() {
        tasks = new TaskService(event -> {
            if (event instanceof TaskDeletedEvent deleted) {
                schedules.onTaskDeleted(deleted);
            }
        });
        schedules = new ScheduleService(tasks);
    }

    @Test
    void createsReadsAndDeletesSchedule() {
        ScheduleResponse item = schedules.createSchedule(request("일정", null));
        assertNotNull(item.getId());
        assertEquals("중", item.getPriority());
        assertEquals("양력", item.getCalendarType());
        assertEquals("", item.getNote());
        assertEquals(item.getId(), schedules.getSchedule(item.getId()).getId());
        assertEquals(1, schedules.getSchedules().size());
        schedules.deleteSchedule(item.getId());
        assertStatus(HttpStatus.NOT_FOUND, () -> schedules.getSchedule(item.getId()));
        assertTrue(schedules.getSchedules().isEmpty());
    }

    @Test
    void updatesAllFieldsAndPreservesId() {
        ScheduleResponse original = schedules.createSchedule(request("기존", null));
        UUID taskId = createTask();
        ScheduleRequest update = request("수정", LocalDate.of(2026, 2, 17));
        update.setCompleted(true);
        update.setPriority("상");
        update.setNote("비고");
        update.setCalendarType("음력");
        update.setLunarDate("2026-01-01");
        update.setTaskId(taskId);
        ScheduleResponse result = schedules.updateSchedule(original.getId(), update);
        assertEquals(original.getId(), result.getId());
        assertEquals("수정", result.getContent());
        assertTrue(result.isCompleted());
        assertEquals("상", result.getPriority());
        assertEquals(update.getDueDate(), result.getDueDate());
        assertEquals("비고", result.getNote());
        assertEquals("음력", result.getCalendarType());
        assertEquals("2026-01-01", result.getLunarDate());
        assertEquals(taskId, result.getTaskId());
        assertEquals(1, schedules.getSchedules().size());
    }

    @Test
    void filtersTodayUpcomingAndUndatedFromSameData() {
        LocalDate now = LocalDate.now(ZoneId.of("Asia/Seoul"));
        schedules.createSchedule(request("어제", now.minusDays(1)));
        UUID today = schedules.createSchedule(request("오늘", now)).getId();
        UUID future = schedules.createSchedule(request("미래", now.plusDays(1))).getId();
        UUID undated = schedules.createSchedule(request("미정", null)).getId();
        assertEquals(java.util.List.of(today), schedules.getSchedules("today", null, null, null,
                null, null, null).stream().map(ScheduleResponse::getId).toList());
        assertEquals(java.util.List.of(future, undated), schedules.getSchedules("upcoming", null,
                null, null, null, null, null).stream().map(ScheduleResponse::getId).toList());
    }

    @Test
    void filtersCalendarMonthRangeAndTask() {
        UUID taskId = createTask();
        ScheduleRequest first = request("월초", LocalDate.of(2026, 12, 1));
        first.setTaskId(taskId);
        UUID id = schedules.createSchedule(first).getId();
        schedules.createSchedule(request("월말", LocalDate.of(2026, 12, 31)));
        schedules.createSchedule(request("다음달", LocalDate.of(2027, 1, 1)));
        assertEquals(2, schedules.getSchedules(null, null, null, null, 2026, 12, null).size());
        assertEquals(2, schedules.getSchedules(null, null, LocalDate.of(2026, 12, 1),
                LocalDate.of(2026, 12, 31), null, null, null).size());
        assertEquals(id, schedules.getSchedules(null, first.getDueDate(), null, null,
                null, null, taskId).getFirst().getId());
        assertEquals(1, schedules.getSchedules(null, null, null, null, null, null, taskId).size());
    }

    @Test
    void rejectsInvalidInputAndTaskReference() {
        assertStatus(HttpStatus.BAD_REQUEST, () -> schedules.createSchedule(request(" ", null)));
        ScheduleRequest invalid = request("일정", null);
        invalid.setPriority("invalid");
        assertStatus(HttpStatus.BAD_REQUEST, () -> schedules.createSchedule(invalid));
        invalid.setPriority("중");
        invalid.setCalendarType("invalid");
        assertStatus(HttpStatus.BAD_REQUEST, () -> schedules.createSchedule(invalid));
        invalid.setCalendarType("음력");
        invalid.setLunarDate("2026-01-01");
        assertStatus(HttpStatus.BAD_REQUEST, () -> schedules.createSchedule(invalid));
        invalid.setDueDate(LocalDate.of(2026, 2, 17));
        invalid.setLunarDate("2026-13-01");
        assertStatus(HttpStatus.BAD_REQUEST, () -> schedules.createSchedule(invalid));
        invalid.setCalendarType("양력");
        invalid.setTaskId(UUID.randomUUID());
        assertStatus(HttpStatus.BAD_REQUEST, () -> schedules.createSchedule(invalid));
        assertTrue(schedules.getSchedules().isEmpty());
    }

    @Test
    void taskDeletionDetachesScheduleAndKeepsData() {
        UUID taskId = createTask();
        ScheduleRequest request = request("연결 일정", null);
        request.setTaskId(taskId);
        UUID id = schedules.createSchedule(request).getId();
        tasks.deleteTask(taskId);
        assertNull(schedules.getSchedule(id).getTaskId());
        assertEquals("연결 일정", schedules.getSchedule(id).getContent());
        assertStatus(HttpStatus.BAD_REQUEST, () -> schedules.createSchedule(request));
    }

    @Test
    void solarUpdateClearsLunarMetadata() {
        ScheduleRequest lunar = request("음력", LocalDate.of(2026, 2, 17));
        lunar.setCalendarType("음력");
        lunar.setLunarDate("2026-01-01");
        UUID id = schedules.createSchedule(lunar).getId();
        ScheduleRequest solar = request("양력", LocalDate.of(2026, 3, 1));
        solar.setCalendarType("양력");
        solar.setLunarDate("2026-01-01");
        solar.setLeapMonth(true);
        ScheduleResponse result = schedules.updateSchedule(id, solar);
        assertNull(result.getLunarDate());
        assertFalse(result.isLeapMonth());
    }

    @Test
    void rejectsInvalidQueryAndMissingId() {
        assertStatus(HttpStatus.BAD_REQUEST, () -> schedules.getSchedules("invalid", null,
                null, null, null, null, null));
        assertStatus(HttpStatus.BAD_REQUEST, () -> schedules.getSchedules(null, null,
                null, null, 2026, 13, null));
        assertStatus(HttpStatus.BAD_REQUEST, () -> schedules.getSchedules("today", LocalDate.now(),
                null, null, null, null, null));
        assertStatus(HttpStatus.BAD_REQUEST, () -> schedules.getSchedules(null, null,
                LocalDate.now(), null, null, null, null));
        UUID id = UUID.randomUUID();
        assertStatus(HttpStatus.NOT_FOUND, () -> schedules.updateSchedule(id, request("수정", null)));
        assertStatus(HttpStatus.NOT_FOUND, () -> schedules.deleteSchedule(id));
    }

    private UUID createTask() {
        TaskRequest request = new TaskRequest();
        request.setContent("업무");
        return tasks.createTask(request).getId();
    }

    private ScheduleRequest request(String content, LocalDate dueDate) {
        ScheduleRequest request = new ScheduleRequest();
        request.setContent(content);
        request.setDueDate(dueDate);
        return request;
    }

    private void assertStatus(HttpStatus expected, Runnable action) {
        ResponseStatusException error = assertThrows(ResponseStatusException.class, action::run);
        assertEquals(expected, error.getStatusCode());
    }
}
