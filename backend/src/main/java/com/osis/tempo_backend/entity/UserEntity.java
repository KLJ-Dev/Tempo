package com.osis.tempo_backend.entity;

import java.time.OffsetDateTime;
import java.util.UUID;

public class UserEntity {

    private UUID userId;
    private String email;
    private String password;
    private String name;
    private String role;
    private Boolean enabled;
    private OffsetDateTime lastLoginAt;

    public UserEntity(
            UUID userId,
            String email,
            String password,
            String name,
            String role,
            Boolean enabled,
            OffsetDateTime lastLoginAt) {
        this.userId = userId;
        this.email = email;
        this.password = password;
        this.name = name;
        this.role = role;
        this.enabled = enabled;
        this.lastLoginAt = lastLoginAt;
    }

    public UUID getUserId() {
        return userId;
    }

    public void setUserId(UUID userId) {
        this.userId = userId;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public String getPassword() {
        return password;
    }

    public void setPassword(String password) {
        this.password = password;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getRole() {
        return role;
    }

    public void setRole(String role) {
        this.role = role;
    }

    public Boolean getEnabled() {
        return enabled;
    }

    public void setEnabled(Boolean enabled) {
        this.enabled = enabled;
    }

    public OffsetDateTime getLastLoginAt() {
        return lastLoginAt;
    }

    public void setLastLoginAt(OffsetDateTime lastLoginAt) {
        this.lastLoginAt = lastLoginAt;
    }
}
