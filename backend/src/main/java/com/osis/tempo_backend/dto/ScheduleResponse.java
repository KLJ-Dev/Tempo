package com.osis.tempo_backend.dto;

import java.time.LocalDate;
import java.util.UUID;

public class ScheduleResponse {

    private boolean completed;
    private String priority;
    private LocalDate dueDate;
    private String content;
    private String note;
    private String calendarType;
    private String lunarDate;
    private boolean leapMonth;
    private UUID taskId;

    public ScheduleResponse(boolean completed,String priority, LocalDate dueDate,
                            String content,String note,String calendarType,
                            String lunarDate,boolean leapMonth,UUID taskId) {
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