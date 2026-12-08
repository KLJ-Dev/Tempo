package com.osis.tempo_backend.model;

import java.util.UUID;
import java.time.LocalDate;

public class Schedule {

    private UUID id;
    private boolean completed;
    private String priority;
    private LocalDate dueDate;
    private String content;
    private String note;
    private String calendarType;
    private String lunarDate;
    private boolean leapMonth;
    private UUID taskId;

    public Schedule(UUID id, boolean completed, String priority, LocalDate dueDate,
                    String content, String note, String calendarType, String lunarDate,
                    boolean leapMonth, UUID taskId){
        this.id =  id;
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

    public void setId(UUID id) {
        this.id = id;
    }

    public boolean isCompleted() {
        return completed;
    }

    public void setCompleted(boolean completed) {
        this.completed = completed;
    }

    public String getPriority() {
        return priority;
    }

    public void setPriority(String priority) {
        this.priority = priority;
    }

    public LocalDate getDueDate() {
        return dueDate;
    }

    public void setDueDate(LocalDate dueDate) {
        this.dueDate = dueDate;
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

    public boolean isLeapMonth() {
        return leapMonth;
    }

    public void setLeapMonth(boolean leapMonth) {
        this.leapMonth = leapMonth;
    }

    public UUID getTaskId() {
        return taskId;
    }

    public void setTaskId(UUID taskId) {
        this.taskId = taskId;
    }
}