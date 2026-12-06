package com.antiscam.ticketing.entity;

import jakarta.persistence.*;
import java.time.OffsetDateTime;

@Entity
@Table(name = "user_notification_prefs")
public class UserNotificationPrefs {

    @Id
    @Column(name = "user_id")
    private Long userId;

    @Column(name = "reminders_enabled", nullable = false)
    private Boolean remindersEnabled = true;

    @Column(name = "host_updates_enabled", nullable = false)
    private Boolean hostUpdatesEnabled = true;

    @Column(name = "new_events_enabled", nullable = false)
    private Boolean newEventsEnabled = true;

    @Column(name = "approvals_enabled", nullable = false)
    private Boolean approvalsEnabled = true;

    @Column(name = "escrow_updates_enabled", nullable = false)
    private Boolean escrowUpdatesEnabled = true;

    @Column(name = "email_enabled", nullable = false)
    private Boolean emailEnabled = true;

    @Column(name = "in_app_enabled", nullable = false)
    private Boolean inAppEnabled = true;

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt = OffsetDateTime.now();

    public UserNotificationPrefs() {}

    public UserNotificationPrefs(Long userId) { this.userId = userId; }

    @PreUpdate
    public void onUpdate() { this.updatedAt = OffsetDateTime.now(); }

    /** Whether the user wants this category at all (transactional messages are always on). */
    public boolean allows(NotificationType.Category category) {
        return switch (category) {
            case TRANSACTIONAL -> true;
            case APPROVALS -> Boolean.TRUE.equals(approvalsEnabled);
            case REMINDERS -> Boolean.TRUE.equals(remindersEnabled);
            case HOST_UPDATES -> Boolean.TRUE.equals(hostUpdatesEnabled);
            case NEW_EVENTS -> Boolean.TRUE.equals(newEventsEnabled);
            case ESCROW -> Boolean.TRUE.equals(escrowUpdatesEnabled);
        };
    }

    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }
    public Boolean getRemindersEnabled() { return remindersEnabled; }
    public void setRemindersEnabled(Boolean v) { this.remindersEnabled = v; }
    public Boolean getHostUpdatesEnabled() { return hostUpdatesEnabled; }
    public void setHostUpdatesEnabled(Boolean v) { this.hostUpdatesEnabled = v; }
    public Boolean getNewEventsEnabled() { return newEventsEnabled; }
    public void setNewEventsEnabled(Boolean v) { this.newEventsEnabled = v; }
    public Boolean getApprovalsEnabled() { return approvalsEnabled; }
    public void setApprovalsEnabled(Boolean v) { this.approvalsEnabled = v; }
    public Boolean getEscrowUpdatesEnabled() { return escrowUpdatesEnabled; }
    public void setEscrowUpdatesEnabled(Boolean v) { this.escrowUpdatesEnabled = v; }
    public Boolean getEmailEnabled() { return emailEnabled; }
    public void setEmailEnabled(Boolean v) { this.emailEnabled = v; }
    public Boolean getInAppEnabled() { return inAppEnabled; }
    public void setInAppEnabled(Boolean v) { this.inAppEnabled = v; }
    public OffsetDateTime getUpdatedAt() { return updatedAt; }
}
