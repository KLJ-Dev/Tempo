package com.osis.tempo_backend.dto;

import java.time.LocalDate;
import java.util.UUID;

public class ScheduleResponse {

    private final UUID id;

    private final boolean completed;
    private final String priority;
    private final LocalDate dueDate;
    private final String content;
    private final String note;
    private final String calendarType;
    private final String lunarDate;
    private final boolean leapMonth;
    private final UUID taskId;

    public ScheduleResponse(UUID id, boolean completed, String priority, LocalDate dueDate,
                            String content, String note, String calendarType,
                            String lunarDate, boolean leapMonth, UUID taskId) {
        this.id = id;
        this.completed = completed;
        this.priority = priority;
        this.dueDate = dueDate;
        this.content = content;
        this.note = note;
        this.calendarType = calendarType;
        this.lunarDate = lunarDate;
        this.leapMonth = leapMonth;
        this.taskId = taskId;
    }

    public UUID getId() {
        return id;
    }

    public boolean isCompleted() {
        return completed;
    }

    public String getPriority() {
        return priority;
    }

    public LocalDate getDueDate() {
        return dueDate;
    }

    public String getContent() {
        return content;
    }

    public String getNote() {
        return note;
    }

    public String getCalendarType() {
        return calendarType;
    }

    public String getLunarDate() {
        return lunarDate;
    }

    public boolean isLeapMonth() {
        return leapMonth;
    }

    public UUID getTaskId() {
        return taskId;
    }
}
