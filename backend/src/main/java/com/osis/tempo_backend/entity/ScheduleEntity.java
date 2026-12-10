package com.osis.tempo_backend.entity;

import java.time.OffsetDateTime;
import java.util.UUID;

public class ScheduleEntity {
    public UUID getScheduleId() {
        return scheduleId;
    }

    public void setScheduleId(UUID scheduleId) {
        this.scheduleId = scheduleId;
    }

    public UUID getUserId() {
        return userId;
    }

    public void setUserId(UUID userId) {
        this.userId = userId;
    }

    public UUID getTaskId() {
        return taskId;
    }

    public void setTaskId(UUID taskId) {
        this.taskId = taskId;
    }

    public String getContent() {
        return content;
    }

    public void setContent(String content) {
        this.content = content;
    }

    public String getNote() {
        return note;
    }

    public void setNote(String note) {
        this.note = note;
    }

    public String getPriority() {
        return priority;
    }

    public void setPriority(String priority) {
        this.priority = priority;
    }

    public Boolean getCompleted() {
        return completed;
    }

    public void setCompleted(Boolean completed) {
        this.completed = completed;
    }

    public OffsetDateTime getDueDate() {
        return dueDate;
    }

    public void setDueDate(OffsetDateTime dueDate) {
        this.dueDate = dueDate;
    }

    public String getCalendarType() {
        return calendarType;
    }

    public void setCalendarType(String calendarType) {
        this.calendarType = calendarType;
    }

    public String getLunarDate() {
        return lunarDate;
    }

    public void setLunarDate(String lunarDate) {
        this.lunarDate = lunarDate;
    }

    public Boolean getLeapMonth() {
        return leapMonth;
    }

    public void setLeapMonth(Boolean leapMonth) {
        this.leapMonth = leapMonth;
    }

    private UUID scheduleId;
    private UUID userId;
    private UUID taskId;
    private String content;
    private String note;
    private String priority;
    private Boolean completed;
    private OffsetDateTime dueDate;
    private String calendarType;
    private String lunarDate;
    private Boolean leapMonth;

    public ScheduleEntity(
            UUID scheduleId,
            UUID userId,
            UUID taskId,
            String content,
            String note,
            String priority,
            Boolean completed,
            OffsetDateTime dueDate,
            String calendarType,
            String lunarDate,
            Boolean leapMonth) {
        this.scheduleId = scheduleId;
        this.userId = userId;
        this.taskId = taskId;
        this.content = content;
        this.note = note;
        this.priority = priority;
        this.completed = completed;
        this.dueDate = dueDate;
        this.calendarType = calendarType;
        this.lunarDate = lunarDate;
        this.leapMonth = leapMonth;
    }
}
