package com.osis.tempo_backend.model;

import java.util.UUID;
import  java.time.LocalDate;

public class Task {

    private UUID id;
    private boolean completed;
    private String priority;
    private LocalDate dueDate;
    private String content;
    private String note;

    public Task(UUID id, boolean completed,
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

    public UUID getParentId() {
        return parentId;
    }

    public void setParentId(UUID parentId) {
        this.parentId = parentId;
    }

    private UUID parentId;
}
