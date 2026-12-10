package com.osis.tempo_backend.entity;

import java.time.OffsetDateTime;
import java.util.UUID;

public class TaskEntity {

    private UUID taskId;
    private UUID userId;
    private UUID parentId;
    private String content;
    private String note;
    private String priority;
    private Boolean completed;

    public OffsetDateTime getDueDate() {
        return dueDate;
    }

    public void setDueDate(OffsetDateTime dueDate) {
        this.dueDate = dueDate;
    }

    public Boolean getCompleted() {
        return completed;
    }

    public void setCompleted(Boolean completed) {
        this.completed = completed;
    }

    public String getPriority() {
        return priority;
    }

    public void setPriority(String priority) {
        this.priority = priority;
    }

    public String getNote() {
        return note;
    }

    public void setNote(String note) {
        this.note = note;
    }

    public String getContent() {
        return content;
    }

    public void setContent(String content) {
        this.content = content;
    }

    public UUID getParentId() {
        return parentId;
    }

    public void setParentId(UUID parentId) {
        this.parentId = parentId;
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

    private OffsetDateTime dueDate;

    public TaskEntity(
            UUID taskId,
            UUID userId,
            UUID parentId,
            String content,
            String note,
            String priority,
            Boolean completed,
            OffsetDateTime dueDate) {
        this.taskId = taskId;
        this.userId = userId;
        this.parentId = parentId;
        this.content = content;
        this.note = note;
        this.priority = priority;
        this.completed = completed;
        this.dueDate = dueDate;
    }
}
