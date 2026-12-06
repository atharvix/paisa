package com.antiscam.ticketing.dto;

import com.antiscam.ticketing.entity.Notification;
import com.antiscam.ticketing.entity.NotificationType;
import com.antiscam.ticketing.entity.UserNotificationPrefs;

import java.time.OffsetDateTime;
import java.util.List;

public class NotificationDTOs {

    public record NotificationResponse(Long id, NotificationType type, String category, String title, String body,
                                       Long eventId, Long ticketId, Long actorUserId, boolean read,
                                       OffsetDateTime createdAt) {
        public static NotificationResponse from(Notification n) {
            return new NotificationResponse(n.getId(), n.getType(), n.getType().getCategory().name(), n.getTitle(),
                    n.getBody(), n.getEventId(), n.getTicketId(), n.getActorUserId(),
                    Boolean.TRUE.equals(n.getIsRead()), n.getCreatedAt());
        }
    }

    public record NotificationListResponse(List<NotificationResponse> items, long unreadCount) {}

    public record UnreadCountResponse(long unreadCount) {}

    public static class PrefsDTO {
        private Boolean remindersEnabled;
        private Boolean hostUpdatesEnabled;
        private Boolean newEventsEnabled;
        private Boolean approvalsEnabled;
        private Boolean escrowUpdatesEnabled;
        private Boolean emailEnabled;
        private Boolean inAppEnabled;

        public PrefsDTO() {}

        public static PrefsDTO from(UserNotificationPrefs p) {
            PrefsDTO d = new PrefsDTO();
            d.remindersEnabled = p.getRemindersEnabled();
            d.hostUpdatesEnabled = p.getHostUpdatesEnabled();
            d.newEventsEnabled = p.getNewEventsEnabled();
            d.approvalsEnabled = p.getApprovalsEnabled();
            d.escrowUpdatesEnabled = p.getEscrowUpdatesEnabled();
            d.emailEnabled = p.getEmailEnabled();
            d.inAppEnabled = p.getInAppEnabled();
            return d;
        }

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
    }
}
