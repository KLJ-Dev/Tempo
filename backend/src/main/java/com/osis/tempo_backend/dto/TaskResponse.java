package com.osis.tempo_backend.dto;

import java.time.LocalDate;
import java.util.UUID;

public class TaskResponse {

    private final UUID id;
    private final boolean completed;
    private final String priority;
    private final LocalDate dueDate;
    private final String content;
    private final String note;
    private final UUID parentId;

    public TaskResponse(UUID id, boolean completed,
                        String priority, LocalDate dueDate,
                        String content, String note, UUID parentId) {
        this.id = id;
        this.completed = completed;
        this.priority = priority;
        this.dueDate = dueDate;
        this.content = content;
        this.note = note;
        this.parentId = parentId;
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

    public UUID getParentId() {
        return parentId;
    }
}